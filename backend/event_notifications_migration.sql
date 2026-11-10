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

drop policy if exists "Recipients can view their notifications" on public.notifications;
create policy "Recipients can view their notifications"
    on public.notifications
    for select
    to authenticated
    using (auth.uid() = recipient_id);

drop policy if exists "Recipients can update their notifications" on public.notifications;
create policy "Recipients can update their notifications"
    on public.notifications
    for update
    to authenticated
    using (auth.uid() = recipient_id)
    with check (auth.uid() = recipient_id);

grant select on public.notifications to authenticated;
revoke update on public.notifications from authenticated;
grant update (dismissed_at, read_at) on public.notifications to authenticated;

create or replace function public.notify_event_participants_of_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    update_type text;
    update_title text;
    update_message text;
begin
    if (to_jsonb(old) - array['current_registrations', 'created_at', 'updated_at'])
        is not distinct from
       (to_jsonb(new) - array['current_registrations', 'created_at', 'updated_at']) then
        return new;
    end if;

    if (to_jsonb(old) -> 'date') is distinct from (to_jsonb(new) -> 'date')
        or (to_jsonb(old) -> 'start_time') is distinct from (to_jsonb(new) -> 'start_time')
        or (to_jsonb(old) -> 'end_time') is distinct from (to_jsonb(new) -> 'end_time')
        or (to_jsonb(old) -> 'mode') is distinct from (to_jsonb(new) -> 'mode')
        or (to_jsonb(old) -> 'venue') is distinct from (to_jsonb(new) -> 'venue')
        or (to_jsonb(old) -> 'registration_deadline') is distinct from (to_jsonb(new) -> 'registration_deadline') then
        update_type := 'warning';
        update_title := 'Event details changed';
        update_message := format(
            'The date, time, venue, or registration details for %s have changed. Please review the updated event details.',
            new.title
        );
    else
        update_type := 'success';
        update_title := 'Event updated';
        update_message := format(
            'The organizer updated details for %s. Please review the event for the latest information.',
            new.title
        );
    end if;

    insert into public.notifications (
        event_id,
        recipient_id,
        notification_type,
        title,
        message
    )
    select
        new.id,
        registrations.student_id,
        update_type,
        update_title,
        update_message
    from public.registrations as registrations
    where registrations.event_id = new.id
      and coalesce(to_jsonb(registrations) ->> 'status', 'active') <> 'cancelled';

    return new;
end;
$$;

drop trigger if exists notify_event_participants_after_update on public.events;
create trigger notify_event_participants_after_update
    after update on public.events
    for each row
    execute function public.notify_event_participants_of_update();

do $$
begin
    if exists (
        select 1
        from pg_publication
        where pubname = 'supabase_realtime'
    ) and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = 'notifications'
    ) then
        alter publication supabase_realtime add table public.notifications;
    end if;
end;
$$;
