-- FINAL SUPABASE MIGRATION
-- Idempotent schema updates for Campus Event Hub
-- Adds event/registration status fields, registration_audit, enforcement triggers, indexes, and constraints.

-- =====================================================
-- 1. EVENT TABLE UPDATES
-- =====================================================

alter table if exists public.events
    add column if not exists status text not null default 'published';

alter table if exists public.events
    drop constraint if exists event_status_check;

alter table if exists public.events
    add constraint event_status_check check (status in ('draft', 'published', 'cancelled'));

alter table if exists public.events
    drop constraint if exists event_time_order;

alter table if exists public.events
    add constraint event_time_order check (start_time < end_time);

alter table if exists public.events
    drop constraint if exists event_max_participants_positive;

alter table if exists public.events
    add constraint event_max_participants_positive check (max_participants > 0);

create index if not exists idx_events_status on public.events(status);
create index if not exists idx_events_registration_deadline on public.events(registration_deadline);
create index if not exists idx_events_organiser_id on public.events(organiser_id);

-- =====================================================
-- 2. REGISTRATION TABLE UPDATES
-- =====================================================

alter table if exists public.registrations
    add column if not exists status text not null default 'active';

alter table if exists public.registrations
    drop constraint if exists registration_status_check;

alter table if exists public.registrations
    add constraint registration_status_check check (status in ('active', 'cancelled'));

create index if not exists idx_registrations_event_id on public.registrations(event_id);
create index if not exists idx_registrations_status on public.registrations(status);

-- =====================================================
-- 3. REGISTRATION AUDIT TABLE
-- =====================================================

create table if not exists public.registration_audit (
    id uuid primary key default gen_random_uuid(),
    event_id uuid references public.events(id) on delete cascade,
    student_id uuid references public.profiles(id) on delete cascade,
    action text not null,
    details jsonb,
    created_at timestamptz default now()
);

alter table if exists public.registration_audit
    add column if not exists id uuid default gen_random_uuid();

alter table if exists public.registration_audit
    add column if not exists event_id uuid references public.events(id) on delete cascade;

alter table if exists public.registration_audit
    add column if not exists student_id uuid references public.profiles(id) on delete cascade;

alter table if exists public.registration_audit
    add column if not exists action text;

alter table if exists public.registration_audit
    add column if not exists details jsonb;

alter table if exists public.registration_audit
    add column if not exists created_at timestamptz default now();

alter table if exists public.registration_audit
    drop constraint if exists registration_audit_pkey;

alter table if exists public.registration_audit
    add constraint registration_audit_pkey primary key (id);

alter table if exists public.registration_audit
    enable row level security;

create index if not exists idx_registration_audit_event_id on public.registration_audit(event_id);
create index if not exists idx_registration_audit_student_id on public.registration_audit(student_id);
create index if not exists idx_registration_audit_created_at on public.registration_audit(created_at);

-- =====================================================
-- 4. RLS POLICY DROPS
-- =====================================================

-- profiles
DROP POLICY IF EXISTS "Allow public read of profiles" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Allow users to update their own profile" ON public.profiles;

-- student_profiles
DROP POLICY IF EXISTS "Allow public read of student profiles" ON public.student_profiles;
DROP POLICY IF EXISTS "Allow students to manage their own profile" ON public.student_profiles;

-- organiser_profiles
DROP POLICY IF EXISTS "Allow public read of organiser profiles" ON public.organiser_profiles;
DROP POLICY IF EXISTS "Allow organisers to manage their own profile" ON public.organiser_profiles;

-- events
DROP POLICY IF EXISTS "Allow public read of events" ON public.events;
DROP POLICY IF EXISTS "Allow organisers to insert events" ON public.events;
DROP POLICY IF EXISTS "Allow organisers to update their own events" ON public.events;
DROP POLICY IF EXISTS "Allow organisers to delete their own events" ON public.events;

-- registrations
DROP POLICY IF EXISTS "Allow students to view their own registrations" ON public.registrations;
DROP POLICY IF EXISTS "Allow students to register for events" ON public.registrations;
DROP POLICY IF EXISTS "Allow students to delete their registrations" ON public.registrations;

-- registration_audit
DROP POLICY IF EXISTS "Allow students to insert their own audit records" ON public.registration_audit;
DROP POLICY IF EXISTS "Allow students to view their own audit records" ON public.registration_audit;

-- =====================================================
-- 5. RLS POLICY CREATION
-- =====================================================

alter table if exists public.profiles enable row level security;
alter table if exists public.student_profiles enable row level security;
alter table if exists public.organiser_profiles enable row level security;
alter table if exists public.events enable row level security;
alter table if exists public.registrations enable row level security;
alter table if exists public.registration_audit enable row level security;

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

create policy "Allow public read of student profiles"
  on public.student_profiles
  for select
  using (true);

create policy "Allow students to manage their own profile"
  on public.student_profiles
  for all
  using (auth.uid() = profile_id);

create policy "Allow public read of organiser profiles"
  on public.organiser_profiles
  for select
  using (true);

create policy "Allow organisers to manage their own profile"
  on public.organiser_profiles
  for all
  using (auth.uid() = profile_id);

create policy "Allow public read of events"
  on public.events
  for select
  using (true);

create policy "Allow organisers to insert events"
  on public.events
  for insert
  with check (
    auth.uid() in (
      select id from public.profiles where role = 'organiser'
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

create policy "Allow students to view their own registrations"
  on public.registrations
  for select
  using (
    auth.uid() = student_id
    or auth.uid() in (
      select organiser_id from public.events where id = event_id
    )
  );

create policy "Allow students to register for events"
  on public.registrations
  for insert
  with check (
    auth.uid() = student_id
    and auth.uid() in (
      select id from public.profiles where role = 'student'
    )
  );

create policy "Allow students to delete their registrations"
  on public.registrations
  for delete
  using (auth.uid() = student_id);

create policy "Allow students to insert their own audit records"
  on public.registration_audit
  for insert
  with check (auth.uid() = student_id);

create policy "Allow students to view their own audit records"
  on public.registration_audit
  for select
  using (
    auth.uid() = student_id
    or auth.uid() in (
      select organiser_id from public.events where public.events.id = public.registration_audit.event_id
    )
  );

-- =====================================================
-- 6. TRIGGER FUNCTION AND TRIGGER
-- =====================================================

drop trigger if exists enforce_registration_capacity_deadline on public.registrations;

create or replace function public.check_registration_capacity_deadline()
returns trigger
language plpgsql
security definer
as $$
declare
    evt public.events%rowtype;
    registration_count integer;
begin
    select * into evt
    from public.events
    where id = new.event_id
    for update;

    if not found then
        raise exception 'Event not found.';
    end if;

    if now() > evt.registration_deadline then
        raise exception 'Registration deadline has passed.';
    end if;

    if tg_op = 'INSERT' then
        select count(*) into registration_count
        from public.registrations
        where event_id = new.event_id;
    else
        select count(*) into registration_count
        from public.registrations
        where event_id = new.event_id
          and id <> new.id;
    end if;

    if registration_count >= evt.max_participants then
        raise exception 'Event is full.';
    end if;

    return new;
end;
$$;

create trigger enforce_registration_capacity_deadline
    before insert or update on public.registrations
    for each row execute function public.check_registration_capacity_deadline();

-- =====================================================
-- 7. AUTH USER TRIGGER
-- =====================================================

drop trigger if exists on_auth_user_created on auth.users;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
    insert into public.profiles (id, name, email, role)
    values (
      new.id,
      coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
      new.email,
      coalesce(new.raw_user_meta_data->>'role', 'student')
    )
    on conflict (id) do nothing;

    return new;
end;
$$;

create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();
