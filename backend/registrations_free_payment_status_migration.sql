-- Migration: Free Event Registration payment_status Constraint Fix
-- Scope: Updates public.registrations.payment_status CHECK constraint so 'free'
--        is permitted alongside preserved historical values ('pending',
--        'completed', 'failed') and NULL (when nullable).
--
-- Safety guarantees:
--   - Verifies public.registrations and payment_status exist before altering
--   - Inspects existing historical rows and preserves all payment IDs/statuses
--   - Replaces ONLY allowed-value CHECK constraints governing payment_status;
--     preserves unrelated validation constraints on payment_status
--   - Idempotent and safe to re-run in PostgreSQL 15+ / Supabase SQL Editor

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
    bad_values_preview    text := '';
begin
    -- 1. Verify table and column exist before making any changes
    if to_regclass('public.registrations') is null then
        raise exception 'Migration aborted: table public.registrations does not exist.';
    end if;

    select is_nullable
    into   col_is_nullable
    from   information_schema.columns
    where  table_schema = 'public'
      and  table_name   = 'registrations'
      and  column_name  = 'payment_status';

    if col_is_nullable is null then
        raise exception 'Migration aborted: column public.registrations.payment_status does not exist.';
    end if;

    -- 2. Inspect historical rows BEFORE dropping/replacing constraints
    select count(*)
    into   bad_row_count
    from   public.registrations
    where  payment_status is not null
      and  payment_status not in ('pending', 'completed', 'failed', 'free');

    if bad_row_count > 0 then
        select string_agg(distinct quote_literal(payment_status), ', ' order by quote_literal(payment_status))
        into   bad_values_preview
        from   public.registrations
        where  payment_status is not null
          and  payment_status not in ('pending', 'completed', 'failed', 'free');

        raise exception 'Migration aborted without modifying data: % existing row(s) in public.registrations have unexpected payment_status values (%). Inspect and preserve/reconcile those values before enforcing registrations_payment_status_check.',
            bad_row_count, bad_values_preview;
    end if;

    -- 3. Identify ONLY allowed-value / conflicting single-column CHECK constraints
    --    on public.registrations.payment_status while preserving unrelated constraints.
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
            execute format(
                'with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_pending using 'pending';

            execute format(
                'with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_completed using 'completed';

            execute format(
                'with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_failed using 'failed';

            execute format(
                'with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_free using 'free';

            -- Neutral lowercase ASCII 8-char probe (same profile as 'free'/'pending'/'failed')
            execute format(
                'with sample(payment_status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_probe using 'probeval';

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
            raise notice 'Replacing conflicting payment_status CHECK constraint: % (%)', rec.conname, rec.condef;
        else
            raise notice 'Preserving unrelated validation CHECK constraint on payment_status: % (%)', rec.conname, rec.condef;
        end if;
    end loop;

    foreach con_name in array constraints_to_drop loop
        execute format('alter table public.registrations drop constraint if exists %I', con_name);
    end loop;

    -- 4. Recreate registrations_payment_status_check preserving NULL compatibility
    if col_is_nullable = 'YES' then
        alter table public.registrations
            add constraint registrations_payment_status_check
            check (
                payment_status in ('pending', 'completed', 'failed', 'free')
                or payment_status is null
            );
    else
        alter table public.registrations
            add constraint registrations_payment_status_check
            check (payment_status in ('pending', 'completed', 'failed', 'free'));
    end if;

    raise notice 'registrations_payment_status_check verified: pending, completed, failed, free% preserved.',
        case when col_is_nullable = 'YES' then ', and NULL' else '' end;
end;
$$;
