-- Campus Event Hub Database Schema

create table if not exists public.profiles (
    id uuid references auth.users(id) on delete cascade primary key,
    role text not null check (role in ('student', 'organiser')),
    name text not null,
    email text not null,
    phone text,
    created_at timestamptz default now()
);

-- 2. STUDENT PROFILES

create table if not exists public.student_profiles (
    profile_id uuid references public.profiles(id) on delete cascade primary key,
    dob date,
    gender text,
    department text,
    year text,
    register_number text unique,
    skills text,
    linkedin_url text,
    github_url text,
    portfolio_url text
);

-- 3. ORGANISER PROFILES

create table if not exists public.organiser_profiles (
    profile_id uuid references public.profiles(id) on delete cascade primary key,
    organization_name text not null,
    experience integer,
    organiser_number text unique,
    linkedin_url text,
    github_url text,
    portfolio_url text
);

-- 4. EVENTS TABLE

create table if not exists public.events (
    id uuid primary key default gen_random_uuid(),

    title text not null,
    description text not null,
    category text not null,

    organiser_id uuid references public.profiles(id) on delete set null,
    organiser_name text not null,

    clubs text,

    date date not null,
    start_time time not null,
    end_time time not null,

    mode text not null
        check (mode in ('online', 'offline', 'hybrid')),

    venue text not null,

    max_participants integer not null,

    registration_deadline timestamptz not null,

    contact_email text not null,
    contact_phone text not null,

    banner_url text,

    type text not null default 'free'
        check (type in ('free', 'paid')),

    price numeric default 0.0,

    poc_name text,
    poc_upi_id text,

    constraint events_type_price_check check (
        (type = 'free' and coalesce(price, 0.0) = 0.0)
        or
        (type = 'paid' and price is not null and price >= 1.0)
    ),

    certificate_available boolean default false,
    certificate_provided boolean not null default false,

    status text not null default 'published'
        constraint event_status_check check (status in ('draft', 'published', 'cancelled')),

    created_at timestamptz default now()
);

alter table public.events
    add column if not exists current_registrations integer not null default 0;

alter table public.events
    alter column current_registrations set default 0;

do $$
begin
    if not exists (
        select 1
        from pg_constraint
        where conrelid = 'public.events'::regclass
          and conname = 'events_current_registrations_nonnegative'
    ) then
        alter table public.events
            add constraint events_current_registrations_nonnegative check (current_registrations >= 0);
    end if;
end;
$$;

-- 5. REGISTRATIONS TABLE

create table if not exists public.registrations (
    id uuid primary key default gen_random_uuid(),

    event_id uuid references public.events(id) on delete cascade,

    student_id uuid references public.profiles(id) on delete cascade,

    payment_id text,

    payment_status text
        constraint registrations_payment_status_check
        check (payment_status in ('pending', 'completed', 'failed', 'free') or payment_status is null),

    registered_at timestamptz default now(),

    constraint unique_student_registration
        unique (event_id, student_id)
);

update public.events
set current_registrations = coalesce(sub.registration_count, 0)
from (
    select event_id, count(*) as registration_count
    from public.registrations
    group by event_id
) as sub
where public.events.id = sub.event_id;

create or replace function public.check_registration_capacity_deadline()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    evt public.events%rowtype;
    audit_details jsonb;
begin
    select * into evt
    from public.events
    where id = new.event_id;

    if not found then
        raise exception 'Event not found.';
    end if;

    if now() > evt.registration_deadline then
        audit_details := jsonb_build_object(
            'blocked_reason', 'DEADLINE',
            'registration_deadline', evt.registration_deadline,
            'attempted_at', now()
        );

        insert into public.registration_audit (event_id, student_id, action, details)
        values (new.event_id, new.student_id, 'REGISTRATION_BLOCKED_DEADLINE', audit_details);

        raise exception 'Registration deadline has passed.';
    end if;

    if evt.current_registrations >= evt.max_participants then
        audit_details := jsonb_build_object(
            'blocked_reason', 'CAPACITY',
            'max_participants', evt.max_participants,
            'current_registrations', evt.current_registrations,
            'attempted_at', now()
        );

        insert into public.registration_audit (event_id, student_id, action, details)
        values (new.event_id, new.student_id, 'REGISTRATION_BLOCKED_CAPACITY', audit_details);

        raise exception 'Event is full.';
    end if;

    return new;
end;
$$;

create trigger enforce_registration_capacity_deadline
before insert on public.registrations
for each row execute function public.check_registration_capacity_deadline();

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

-- 6. REGISTRATION AUDIT TABLE

create table if not exists public.registration_audit (
    id uuid primary key default gen_random_uuid(),
    event_id uuid references public.events(id) on delete cascade,
    student_id uuid references public.profiles(id) on delete cascade,
    action text not null,
    details jsonb,
    created_at timestamptz default now()
);

-- ENABLE RLS

alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.organiser_profiles enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;

-- PROFILES POLICIES

create policy "Allow public read of profiles"
on public.profiles
for select
using (true);

create policy "Allow users to insert their own profile"
on public.profiles
for insert
with check (auth.uid() = id);

create policy "Allow users to update their own profile"
on public.profiles
for update
using (auth.uid() = id);

-- STUDENT PROFILE POLICIES

create policy "Allow public read of student profiles"
on public.student_profiles
for select
using (true);

create policy "Allow students to manage their own profile"
on public.student_profiles
for all
using (auth.uid() = profile_id);

-- ORGANISER PROFILE POLICIES

create policy "Allow public read of organiser profiles"
on public.organiser_profiles
for select
using (true);

create policy "Allow organisers to manage their own profile"
on public.organiser_profiles
for all
using (auth.uid() = profile_id);

-- EVENT POLICIES

create policy "Allow public read of events"
on public.events
for select
using (true);

create policy "Allow organisers to insert events"
on public.events
for insert
with check (
    auth.uid() in (
        select id
        from public.profiles
        where role = 'organiser'
    )
);

create policy "Allow organisers to update their own events"
on public.events
for update
using (auth.uid() = organiser_id);

create policy "Allow organisers to delete their own events"
on public.events
for delete
using (auth.uid() = organiser_id);

-- REGISTRATION POLICIES

create policy "Allow students to view their own registrations"
on public.registrations
for select
using (
    auth.uid() = student_id
    or
    auth.uid() in (
        select organiser_id
        from public.events
        where id = event_id
    )
);

create policy "Allow students to register for events"
on public.registrations
for insert
with check (
    auth.uid() = student_id
    and
    auth.uid() in (
        select id
        from public.profiles
        where role = 'student'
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

create policy "Allow students to delete their registrations"
on public.registrations
for delete
using (
    auth.uid() = student_id
    and coalesce(payment_status, 'free') in ('free', 'pending', 'failed')
);

-- REGISTRATION AUDIT POLICIES

create policy "Allow students to insert their own audit records"
on public.registration_audit
for insert
with check (auth.uid() = student_id);

create policy "Allow students to view their own audit records"
on public.registration_audit
for select
using (auth.uid() = student_id
    or
    auth.uid() in (
        select organiser_id
        from public.events
        where public.events.id = public.registration_audit.event_id
    )
);

-- AUTO PROFILE CREATION TRIGGER

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin

    insert into public.profiles (
        id,
        name,
        email,
        role
    )
    values (
        new.id,
        coalesce(
            new.raw_user_meta_data->>'name',
            split_part(new.email, '@', 1)
        ),
        new.email,
        coalesce(
            new.raw_user_meta_data->>'role',
            'student'
        )
    )
    on conflict (id) do nothing;

    return new;

end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- 7. NOTIFICATIONS TABLE & EVENT UPDATE TRIGGER

create table if not exists public.notifications (
    id uuid primary key default gen_random_uuid(),
    event_id uuid references public.events(id) on delete cascade,
    recipient_id uuid not null references public.profiles(id) on delete cascade,
    notification_type text not null check (notification_type in ('success', 'warning', 'critical')),
    title text not null,
    message text not null,
    created_at timestamptz not null default now(),
    dismissed_at timestamptz,
    read_at timestamptz
);

create index if not exists notifications_recipient_created_at_idx
    on public.notifications (recipient_id, created_at desc);

alter table public.notifications enable row level security;

create policy "Recipients can view their notifications"
on public.notifications
for select
to authenticated
using (auth.uid() = recipient_id);

create policy "Recipients can update their notifications"
on public.notifications
for update
to authenticated
using (auth.uid() = recipient_id)
with check (auth.uid() = recipient_id);

revoke all on table public.notifications from public, anon, authenticated;
grant select on table public.notifications to authenticated;
grant update (dismissed_at, read_at) on table public.notifications to authenticated;

create or replace function public.notify_event_participants_of_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
    if (to_jsonb(old) - array['current_registrations', 'created_at', 'updated_at'])
        is not distinct from
       (to_jsonb(new) - array['current_registrations', 'created_at', 'updated_at']) then
        return new;
    end if;

    insert into public.notifications (
        event_id,
        recipient_id,
        notification_type,
        title,
        message
    )
    select distinct
        new.id,
        registrations.student_id,
        'warning',
        'Event details changed',
        format(
            'The date, time, venue, or details for "%s" have changed. Please review the updated event details.',
            coalesce(new.title, 'this event')
        )
    from public.registrations as registrations
    where registrations.event_id = new.id
      and registrations.student_id is not null
      and lower(coalesce(to_jsonb(registrations) ->> 'status', 'active')) <> 'cancelled'
      and exists (
          select 1
          from public.profiles as recipient_profile
          where recipient_profile.id = registrations.student_id
      );

    return new;
end;
$$;

drop trigger if exists notify_event_participants_after_update on public.events;

create trigger notify_event_participants_after_update
after update on public.events
for each row
execute function public.notify_event_participants_of_update();

-- 8. ORGANISER PAYOUT ACCOUNTS, PAYMENT ORDERS & PAYOUT LEDGER

create table if not exists public.organiser_payout_accounts (
    profile_id uuid primary key references public.profiles(id) on delete cascade,
    payout_method text not null check (payout_method in ('upi', 'bank_transfer')),
    account_holder_name text not null,
    upi_id text,
    bank_name text,
    bank_account_number text,
    account_number_last4 text,
    ifsc_code text,
    verification_status text not null default 'pending' check (verification_status in ('pending', 'verified')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

alter table public.organiser_payout_accounts enable row level security;

create policy "Organisers can view their own payout account"
on public.organiser_payout_accounts
for select
to authenticated
using (
    auth.uid() = profile_id
    and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role = 'organiser'
    )
);

create policy "Organisers can insert their own payout account"
on public.organiser_payout_accounts
for insert
to authenticated
with check (
    auth.uid() = profile_id
    and exists (
        select 1 from public.profiles p
        where p.id = auth.uid() and p.role = 'organiser'
    )
);

create policy "Organisers can update their own payout account"
on public.organiser_payout_accounts
for update
to authenticated
using (auth.uid() = profile_id)
with check (auth.uid() = profile_id);

create table if not exists public.payment_orders (
    id uuid primary key default gen_random_uuid(),
    event_id uuid not null references public.events(id) on delete cascade,
    student_id uuid not null references public.profiles(id) on delete cascade,
    organiser_id uuid references public.profiles(id) on delete set null,
    razorpay_order_id text unique not null,
    razorpay_payment_id text unique,
    razorpay_signature text,
    amount_paise integer not null check (amount_paise >= 100),
    currency text not null default 'INR',
    status text not null default 'created'
        check (status in ('created', 'paid', 'failed', 'refund_pending', 'refunded')),
    failure_reason text,
    refund_id text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index if not exists idx_payment_orders_event_id on public.payment_orders(event_id);
create index if not exists idx_payment_orders_student_id on public.payment_orders(student_id);
create index if not exists idx_payment_orders_organiser_id on public.payment_orders(organiser_id);

alter table public.payment_orders enable row level security;

create policy "Students and event organisers can view relevant payment orders"
on public.payment_orders
for select
to authenticated
using (
    auth.uid() = student_id
    or auth.uid() = organiser_id
);

alter table public.registrations
    add column if not exists order_id uuid references public.payment_orders(id) on delete set null,
    add column if not exists amount_paid numeric not null default 0.0,
    add column if not exists payment_proof_url text,
    add column if not exists ticket_code text default ('CEH-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
    add column if not exists checked_in_at timestamptz;

create unique index if not exists idx_registrations_ticket_code
    on public.registrations(ticket_code);

create unique index if not exists idx_registrations_unique_utr_per_event
    on public.registrations (event_id, lower(trim(payment_id)))
    where payment_id is not null and length(trim(payment_id)) > 0;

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

create table if not exists public.payout_ledger (
    id uuid primary key default gen_random_uuid(),
    order_id uuid unique not null references public.payment_orders(id) on delete cascade,
    event_id uuid not null references public.events(id) on delete cascade,
    organiser_id uuid references public.profiles(id) on delete set null,
    gross_amount_paise integer not null check (gross_amount_paise >= 0),
    platform_fee_paise integer not null default 0 check (platform_fee_paise >= 0),
    net_amount_paise integer not null check (net_amount_paise >= 0),
    settlement_status text not null default 'pending'
        check (settlement_status in ('pending', 'processing', 'settled', 'reversed')),
    settled_at timestamptz,
    created_at timestamptz not null default now()
);

create index if not exists idx_payout_ledger_organiser_id on public.payout_ledger(organiser_id);
create index if not exists idx_payout_ledger_event_id on public.payout_ledger(event_id);

alter table public.payout_ledger enable row level security;

create policy "Organisers can view their own payout ledger"
on public.payout_ledger
for select
to authenticated
using (auth.uid() = organiser_id);

-- 9. DIRECT UPI PAYMENT VERIFICATION NOTIFICATIONS & PROOF STORAGE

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
