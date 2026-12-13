-- Migration: Direct UPI QR + UTR Verification Workflow
-- Enables per-event POC UPI payments without requiring third-party KYC or platform payment custody.
-- Safe, idempotent, and compatible with existing free and paid event records.

-- =====================================================
-- 1. ADD PER-EVENT POC PAYMENT FIELDS ON public.events
-- =====================================================

alter table public.events
    add column if not exists poc_name text,
    add column if not exists poc_upi_id text;

-- =====================================================
-- 2. ADD PROOF COLUMN & UNIQUE UTR INDEX ON public.registrations
-- =====================================================

alter table public.registrations
    add column if not exists payment_proof_url text;

create unique index if not exists idx_registrations_unique_utr_per_event
    on public.registrations (event_id, lower(trim(payment_id)))
    where payment_id is not null and length(trim(payment_id)) > 0;

-- =====================================================
-- 3. KEEP current_registrations ACCURATE ON REJECTION / CANCELLATION
-- =====================================================

create or replace function public.maintain_event_registration_count()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    target_event_id uuid;
begin
    if (TG_OP = 'DELETE') then
        target_event_id := old.event_id;
    else
        target_event_id := new.event_id;
    end if;

    if target_event_id is not null then
        update public.events
        set current_registrations = (
            select count(*)
            from public.registrations r
            where r.event_id = target_event_id
              and coalesce(r.status, 'active') <> 'cancelled'
              and coalesce(r.payment_status, 'free') <> 'failed'
        )
        where id = target_event_id;
    end if;

    if (TG_OP = 'UPDATE' and old.event_id is distinct from new.event_id and old.event_id is not null) then
        update public.events
        set current_registrations = (
            select count(*)
            from public.registrations r
            where r.event_id = old.event_id
              and coalesce(r.status, 'active') <> 'cancelled'
              and coalesce(r.payment_status, 'free') <> 'failed'
        )
        where id = old.event_id;
    end if;

    return null;
end;
$$;

drop trigger if exists maintain_event_registration_count on public.registrations;

create trigger maintain_event_registration_count
    after insert or delete or update of event_id, status, payment_status on public.registrations
    for each row execute function public.maintain_event_registration_count();

-- =====================================================
-- 4. STUDENT NOTIFICATION TRIGGER ON UTR VERIFICATION
-- =====================================================

create or replace function public.notify_student_on_payment_verification()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    event_title text;
begin
    if coalesce(old.payment_status, '') = 'pending'
       and new.payment_status in ('completed', 'failed')
       and new.student_id is not null then

        select title into event_title
        from public.events
        where id = new.event_id;

        if new.payment_status = 'completed' then
            insert into public.notifications (
                event_id,
                recipient_id,
                notification_type,
                title,
                message
            ) values (
                new.event_id,
                new.student_id,
                'success',
                'Payment Verified',
                format(
                    'Your UPI payment (UTR: %s) for "%s" has been verified by the organiser. Your QR Entry Pass is now unlocked!',
                    coalesce(new.payment_id, 'N/A'),
                    coalesce(event_title, 'the event')
                )
            );
        else
            insert into public.notifications (
                event_id,
                recipient_id,
                notification_type,
                title,
                message
            ) values (
                new.event_id,
                new.student_id,
                'critical',
                'Payment Verification Rejected',
                format(
                    'Your submitted UTR (%s) for "%s" could not be verified by the event POC. Withdraw the failed registration to retry with a valid UTR.',
                    coalesce(new.payment_id, 'N/A'),
                    coalesce(event_title, 'the event')
                )
            );
        end if;
    end if;

    return new;
end;
$$;

drop trigger if exists notify_student_after_payment_verification on public.registrations;

create trigger notify_student_after_payment_verification
    after update of payment_status on public.registrations
    for each row
    execute function public.notify_student_on_payment_verification();

-- =====================================================
-- 5. HARDENED RLS FOR FREE + DIRECT UPI PENDING REGISTRATIONS
-- =====================================================

drop policy if exists "Allow students to register for events" on public.registrations;
create policy "Allow students to register for events"
    on public.registrations
    for insert
    with check (
        auth.uid() = student_id
        and auth.uid() in (
            select id from public.profiles where role = 'student'
        )
        and (
            (
                payment_status = 'free'
                and exists (
                    select 1
                    from public.events e
                    where e.id = event_id
                      and e.type = 'free'
                      and coalesce(e.price, 0.0) = 0.0
                )
            )
            or
            (
                payment_status = 'pending'
                and payment_id is not null
                and length(trim(payment_id)) >= 8
                and exists (
                    select 1
                    from public.events e
                    where e.id = event_id
                      and e.type = 'paid'
                      and e.price >= 1.0
                )
            )
        )
    );

drop policy if exists "Allow students to delete their registrations" on public.registrations;
create policy "Allow students to delete their registrations"
    on public.registrations
    for delete
    using (
        auth.uid() = student_id
        and coalesce(payment_status, 'free') in ('free', 'pending', 'failed')
    );

drop policy if exists "Allow organisers to check in event attendees" on public.registrations;
drop policy if exists "Allow organisers to manage event registrations" on public.registrations;
create policy "Allow organisers to manage event registrations"
    on public.registrations
    for update
    to authenticated
    using (
        auth.uid() in (
            select organiser_id from public.events where id = event_id
        )
    )
    with check (
        auth.uid() in (
            select organiser_id from public.events where id = event_id
        )
    );

-- =====================================================
-- 6. PRIVATE PAYMENT PROOFS STORAGE BUCKET & RLS
-- =====================================================

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

drop policy if exists "Students can upload their own payment proofs" on storage.objects;
create policy "Students can upload their own payment proofs"
    on storage.objects
    for insert
    to authenticated
    with check (
        bucket_id = 'payment-proofs'
        and (storage.foldername(name))[1] = auth.uid()::text
    );

drop policy if exists "Students and event organisers can view payment proofs" on storage.objects;
create policy "Students and event organisers can view payment proofs"
    on storage.objects
    for select
    to authenticated
    using (
        bucket_id = 'payment-proofs'
        and (
            (storage.foldername(name))[1] = auth.uid()::text
            or exists (
                select 1
                from public.registrations r
                join public.events e on e.id = r.event_id
                where r.payment_proof_url = name
                  and e.organiser_id = auth.uid()
            )
        )
    );
