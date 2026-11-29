-- Migration: Free Events Policy Enforcement
-- Permanently transitions Campus Event Hub to 100% free events.
-- Safe, idempotent, and non-destructive to historical records.

-- 1. Normalize existing events to zero price and 'free' type
update public.events
set price = 0.0,
    type = 'free'
where price <> 0.0 or type <> 'free' or price is null or type is null;

-- 2. Ensure default values on events columns
alter table public.events
    alter column price set default 0.0,
    alter column type set default 'free';

-- 3. Catalog-safe constraint replacement for events table
do $$
begin
    if exists (
        select 1
        from information_schema.table_constraints
        where table_schema = 'public'
          and table_name = 'events'
          and constraint_name = 'events_type_check'
    ) then
        alter table public.events drop constraint events_type_check;
    end if;

    if exists (
        select 1
        from information_schema.table_constraints
        where table_schema = 'public'
          and table_name = 'events'
          and constraint_name = 'events_free_only_check'
    ) then
        alter table public.events drop constraint events_free_only_check;
    end if;

    alter table public.events
        add constraint events_free_only_check
        check (type is not null and type = 'free' and price is not null and price = 0.0);
end;
$$;

-- 4. Preserve registrations payment_status compatibility for historical records
-- while ensuring 'free' is explicitly recognized alongside existing states
do $$
begin
    if exists (
        select 1
        from information_schema.table_constraints
        where table_schema = 'public'
          and table_name = 'registrations'
          and constraint_name = 'registrations_payment_status_check'
    ) then
        alter table public.registrations
            drop constraint registrations_payment_status_check;
    end if;

    alter table public.registrations
        add constraint registrations_payment_status_check
        check (payment_status in ('pending', 'completed', 'failed', 'free') or payment_status is null);
end;
$$;
