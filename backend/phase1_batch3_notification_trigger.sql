-- Migration: Phase 1 — Batch 3 of 4: Event Update Notification Function & Trigger
-- Prerequisites: Batches 1 and 2 committed. Submit this batch INDIVIDUALLY in
-- Supabase SQL Editor and verify before running Batch 4.
--
-- Scope:
--   - Create or replace public.notify_event_participants_of_update() as
--     SECURITY DEFINER with pinned search_path = public, pg_temp
--   - Skip counter-only, timestamp-only, or no-op updates on public.events
--   - Insert one notification per DISTINCT non-cancelled, non-orphaned
--     registered student
--   - Revoke direct EXECUTE from public / anon / authenticated
--   - Recreate trigger notify_event_participants_after_update on public.events
--
-- Idempotent: Safe to re-run independently in PostgreSQL 15+.

do $$
begin
    if to_regclass('public.events') is null
       or to_regclass('public.notifications') is null
       or to_regclass('public.registrations') is null
       or to_regclass('public.profiles') is null then
        raise exception 'Batch 3 aborted: events, notifications, registrations, and profiles must exist (complete Batches 1 & 2 first).';
    end if;
end;
$$;

create or replace function public.notify_event_participants_of_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    notification_body text;
begin
    -- Ignore counter-only, timestamp-only, or no-op updates
    if (to_jsonb(old) - array['current_registrations', 'created_at', 'updated_at'])
        is not distinct from
       (to_jsonb(new) - array['current_registrations', 'created_at', 'updated_at'])
    then
        return new;
    end if;

    notification_body := format(
        'The date, time, venue, or details for "%s" have changed. Please review the updated event details.',
        coalesce(new.title, 'this event')
    );

    -- Deduplicate per student_id and skip cancelled or orphaned registrations
    insert into public.notifications (
        event_id,
        recipient_id,
        notification_type,
        title,
        message
    )
    select distinct
        new.id,
        r.student_id,
        'warning',
        'Event details changed',
        notification_body
    from   public.registrations r
    where  r.event_id   = new.id
      and  r.student_id is not null
      and  lower(coalesce(to_jsonb(r) ->> 'status', 'active')) <> 'cancelled'
      and  exists (
               select 1
               from   public.profiles p
               where  p.id = r.student_id
           );

    return new;
end;
$$;

revoke all on function public.notify_event_participants_of_update() from public, anon, authenticated;

drop trigger if exists notify_event_participants_after_update on public.events;
create trigger notify_event_participants_after_update
    after update on public.events
    for each row
    execute function public.notify_event_participants_of_update();
