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
        check (type = 'free'),

    price numeric default 0.0
        check (price = 0.0),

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
begin
    if (TG_OP = 'INSERT') then
        update public.events
        set current_registrations = current_registrations + 1
        where id = new.event_id;

    elsif (TG_OP = 'DELETE') then
        update public.events
        set current_registrations = greatest(current_registrations - 1, 0)
        where id = old.event_id;

    elsif (TG_OP = 'UPDATE') then
        if old.event_id is distinct from new.event_id then
            update public.events
            set current_registrations = greatest(current_registrations - 1, 0)
            where id = old.event_id;

            update public.events
            set current_registrations = current_registrations + 1
            where id = new.event_id;
        end if;
    end if;

    return null;
end;
$$;

drop trigger if exists maintain_event_registration_count on public.registrations;

create trigger maintain_event_registration_count
after insert or delete or update of event_id on public.registrations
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
);

create policy "Allow students to delete their registrations"
on public.registrations
for delete
using (auth.uid() = student_id);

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
