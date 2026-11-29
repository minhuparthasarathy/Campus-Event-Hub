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
declare
    col_is_nullable       text;
    pay_status_attnum     smallint;
    rec                   record;
    inner_expr            text;
    is_unrelated          boolean;
    passes_pending        boolean;
    passes_completed      boolean;
    passes_failed         boolean;
    passes_free           boolean;
    passes_probe          boolean;
    constraints_to_drop   text[] := array[]::text[];
    con_name              text;
    bad_row_count         bigint := 0;
begin
    if to_regclass('public.registrations') is null then
        raise exception 'Free events migration aborted: table public.registrations does not exist.';
    end if;

    select is_nullable
    into   col_is_nullable
    from   information_schema.columns
    where  table_schema = 'public'
      and  table_name   = 'registrations'
      and  column_name  = 'payment_status';

    if col_is_nullable is null then
        raise exception 'Free events migration aborted: column public.registrations.payment_status does not exist.';
    end if;

    select count(*)
    into   bad_row_count
    from   public.registrations
    where  payment_status is not null
      and  payment_status not in ('pending', 'completed', 'failed', 'free');

    if bad_row_count > 0 then
        raise exception 'Free events migration aborted: % existing row(s) in public.registrations have unexpected payment_status values outside (pending, completed, failed, free).', bad_row_count;
    end if;

    select attnum
    into   pay_status_attnum
    from   pg_attribute
    where  attrelid = 'public.registrations'::regclass
      and  attname  = 'payment_status'
      and  not attisdropped;

    for rec in
        select c.conname,
               pg_get_constraintdef(c.oid) as condef
        from   pg_constraint c
        where  c.conrelid              = 'public.registrations'::regclass
          and  c.contype               = 'c'
          and  array_length(c.conkey, 1) = 1
          and  c.conkey[1]             = pay_status_attnum
    loop
        if rec.conname = 'registrations_payment_status_check' then
            constraints_to_drop := array_append(constraints_to_drop, rec.conname);
            continue;
        end if;

        inner_expr := regexp_replace(rec.condef, '\s+NOT\s+VALID\s*$', '', 'i');
        inner_expr := regexp_replace(inner_expr, '^\s*CHECK\s*\((.*)\)\s*$', '\1', 'is');

        is_unrelated := true;
        begin
            execute format('with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample', inner_expr) into passes_pending using 'pending';
            execute format('with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample', inner_expr) into passes_completed using 'completed';
            execute format('with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample', inner_expr) into passes_failed using 'failed';
            execute format('with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample', inner_expr) into passes_free using 'free';
            execute format('with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample', inner_expr) into passes_probe using 'probeval';

            if not (passes_pending and passes_completed and passes_failed and passes_free and passes_probe) then
                is_unrelated := false;
            end if;
        exception
            when others then
                if rec.condef ~* '(= any| in \(|''pending''|''completed''|''failed''|''free''|''paid''|''refunded'')' then
                    is_unrelated := false;
                end if;
        end;

        if not is_unrelated then
            constraints_to_drop := array_append(constraints_to_drop, rec.conname);
        end if;
    end loop;

    foreach con_name in array constraints_to_drop loop
        execute format('alter table public.registrations drop constraint if exists %I', con_name);
    end loop;

    if col_is_nullable = 'YES' then
        alter table public.registrations
            add constraint registrations_payment_status_check
            check (payment_status in ('pending', 'completed', 'failed', 'free') or payment_status is null);
    else
        alter table public.registrations
            add constraint registrations_payment_status_check
            check (payment_status in ('pending', 'completed', 'failed', 'free'));
    end if;
end;
$$;
