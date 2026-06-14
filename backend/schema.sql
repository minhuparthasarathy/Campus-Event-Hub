-- Campus Event Hub - PostgreSQL Database Schema
-- Run these queries in your Supabase SQL Editor to set up the database tables and security policies.

-- 1. Profiles Table linked to Auth Users
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  role text not null check (role in ('student', 'organiser')),
  name text not null,
  email text not null,
  phone text,
  created_at timestamptz default now()
);

-- 2. Student Details (1:1 with Profile)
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

-- 3. Organiser Details (1:1 with Profile)
create table if not exists public.organiser_profiles (
  profile_id uuid references public.profiles(id) on delete cascade primary key,
  organization_name text not null,
  experience integer,
  organiser_number text unique
);

-- 4. Events Table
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
  mode text not null check (mode in ('online', 'offline', 'hybrid')),
  venue text not null,
  max_participants integer not null,
  registration_deadline timestamptz not null,
  contact_email text not null,
  contact_phone text not null,
  banner_url text,
  type text not null check (type in ('free', 'paid')),
  price numeric default 0.0,
  certificate_available boolean default false,
  created_at timestamptz default now()
);

-- 5. Registrations Table
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid references public.events(id) on delete cascade,
  student_id uuid references public.profiles(id) on delete cascade,
  payment_id text,
  payment_status text check (payment_status in ('pending', 'completed', 'failed')),
  registered_at timestamptz default now(),
  constraint unique_student_registration unique (event_id, student_id)
);

-- Enable Row Level Security (RLS)
alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.organiser_profiles enable row level security;
alter table public.events enable row level security;
alter table public.registrations enable row level security;

-- Row Level Security Policies

-- PROFILES
create policy "Allow public read of profiles" on public.profiles 
  for select using (true);

create policy "Allow users to insert their own profile" on public.profiles 
  for insert with check (auth.uid() = id);

create policy "Allow users to update their own profile" on public.profiles 
  for update using (auth.uid() = id);

-- STUDENT PROFILES
create policy "Allow public read of student profiles" on public.student_profiles 
  for select using (true);

create policy "Allow students to manage their own profile" on public.student_profiles 
  for all using (auth.uid() = profile_id);

-- ORGANISER PROFILES
create policy "Allow public read of organiser profiles" on public.organiser_profiles 
  for select using (true);

create policy "Allow organisers to manage their own profile" on public.organiser_profiles 
  for all using (auth.uid() = profile_id);

-- EVENTS
create policy "Allow public read of events" on public.events 
  for select using (true);

create policy "Allow organisers to insert events" on public.events 
  for insert with check (
    auth.uid() in (select id from public.profiles where role = 'organiser')
  );

create policy "Allow organisers to update their own events" on public.events 
  for update using (auth.uid() = organiser_id);

create policy "Allow organisers to delete their own events" on public.events 
  for delete using (auth.uid() = organiser_id);

-- REGISTRATIONS
create policy "Allow students to view their own registrations" on public.registrations 
  for select using (
    auth.uid() = student_id or 
    auth.uid() in (select organiser_id from public.events where id = event_id)
  );

create policy "Allow students to register for events" on public.registrations 
  for insert with check (
    auth.uid() = student_id and 
    auth.uid() in (select id from public.profiles where role = 'student')
  );

create policy "Allow students to delete their registrations" on public.registrations 
  for delete using (auth.uid() = student_id);
  create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'student')
  )
  on conflict (id) do nothing; -- Prevents signup failures if a profile already exists
  return new;
end;
$$ language plpgsql security definer;
create policy "Allow users to insert their own profile" on public.profiles 
  for insert with check (auth.uid() = id);

create policy "Allow users to update their own profile" on public.profiles 
  for update using (auth.uid() = id);

- Create or replace the trigger function
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'student')
  );
  return new;
end;
$$ language plpgsql security definer;

-- Bind the trigger function to the auth.users table
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

