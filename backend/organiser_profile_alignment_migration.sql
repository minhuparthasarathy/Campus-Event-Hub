-- Migration: Organiser Profile Alignment
-- Adds social profile URL columns to public.organiser_profiles if they do not already exist.
-- Safe and non-destructive.

do $$
begin
    if not exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'organiser_profiles'
          and column_name = 'linkedin_url'
    ) then
        alter table public.organiser_profiles
            add column linkedin_url text;
    end if;

    if not exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'organiser_profiles'
          and column_name = 'github_url'
    ) then
        alter table public.organiser_profiles
            add column github_url text;
    end if;

    if not exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'organiser_profiles'
          and column_name = 'portfolio_url'
    ) then
        alter table public.organiser_profiles
            add column portfolio_url text;
    end if;
end;
$$;
