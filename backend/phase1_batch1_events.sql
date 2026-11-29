-- Migration: Phase 1 — Batch 1 of 4: Events Table Reconciliation
-- Submit this batch INDIVIDUALLY in Supabase SQL Editor and verify before
-- running Batch 2.
--
-- Scope:
--   - Verify public.events exists
--   - Ensure public.events.certificate_provided exists (migrate from
--     certificate_available if present, backfill NULLs -> false, NOT NULL)
--   - Ensure public.events.status exists (default 'published', NOT NULL)
--   - Reconcile ONLY allowed-value CHECK constraints governing events.status
--     so the exact permitted values are ('draft', 'published', 'cancelled'),
--     while PRESERVING any unrelated validation constraints on events.status
--     (e.g. char_length(status) > 0, lowercase checks, whitespace checks).
--
-- Idempotent: Safe to re-run independently in PostgreSQL 15+.

do $$
declare
    status_attnum    smallint;
    rec              record;
    inner_expr       text;
    is_unrelated     boolean;
    passes_draft     boolean;
    passes_published boolean;
    passes_cancelled boolean;
    passes_probe     boolean;
begin
    if to_regclass('public.events') is null then
        raise exception 'Batch 1 aborted: table public.events does not exist. Apply base backend/schema.sql first.';
    end if;

    -- ------------------------------------------------------------------------
    -- 1. certificate_provided column
    -- ------------------------------------------------------------------------
    if not exists (
        select 1
        from   information_schema.columns
        where  table_schema = 'public'
          and  table_name   = 'events'
          and  column_name  = 'certificate_provided'
    ) then
        alter table public.events
            add column certificate_provided boolean;

        if exists (
            select 1
            from   information_schema.columns
            where  table_schema = 'public'
              and  table_name   = 'events'
              and  column_name  = 'certificate_available'
        ) then
            execute 'update public.events set certificate_provided = coalesce(certificate_available, false)';
        end if;
    end if;

    update public.events
    set    certificate_provided = false
    where  certificate_provided is null;

    alter table public.events
        alter column certificate_provided set default false,
        alter column certificate_provided set not null;

    -- ------------------------------------------------------------------------
    -- 2. status column + selective CHECK constraint reconciliation
    -- ------------------------------------------------------------------------
    if not exists (
        select 1
        from   information_schema.columns
        where  table_schema = 'public'
          and  table_name   = 'events'
          and  column_name  = 'status'
    ) then
        alter table public.events
            add column status text default 'published';
    end if;

    select attnum
    into   status_attnum
    from   pg_attribute
    where  attrelid = 'public.events'::regclass
      and  attname  = 'status'
      and  not attisdropped;

    -- Inspect every single-column CHECK constraint on public.events.status.
    -- Replace ONLY constraints that govern allowed status values (or block any
    -- of 'draft', 'published', 'cancelled'). Preserve unrelated validation rules
    -- such as char_length(status) > 0 or status = lower(status).
    for rec in
        select c.conname,
               pg_get_constraintdef(c.oid) as condef
        from   pg_constraint c
        where  c.conrelid              = 'public.events'::regclass
          and  c.contype               = 'c'
          and  array_length(c.conkey, 1) = 1
          and  c.conkey[1]             = status_attnum
    loop
        -- Always replace our canonical constraint name so its definition is
        -- guaranteed exact (no reliance on regex inspection).
        if rec.conname = 'event_status_check' then
            execute format('alter table public.events drop constraint %I', rec.conname);
            raise notice 'Dropped existing event_status_check for exact recreation.';
            continue;
        end if;

        -- Strip outer CHECK (...) wrapper and optional trailing NOT VALID
        inner_expr := regexp_replace(rec.condef, '\s+NOT\s+VALID\s*$', '', 'i');
        inner_expr := regexp_replace(inner_expr, '^\s*CHECK\s*\((.*)\)\s*$', '\1', 'is');

        is_unrelated := true;
        begin
            execute format(
                'with sample(status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_draft using 'draft';

            execute format(
                'with sample(status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_published using 'published';

            execute format(
                'with sample(status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_cancelled using 'cancelled';

            -- Neutral lowercase ASCII 8-char probe (same length/character profile as valid values)
            execute format(
                'with sample(status) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_probe using 'probeval';

            -- A constraint governs allowed values (or conflicts with required values) if:
            --   a) it rejects any of ('draft', 'published', 'cancelled'), OR
            --   b) it rejects a neutral probe string (i.e. whitelists specific enum strings).
            if not (passes_draft and passes_published and passes_cancelled and passes_probe) then
                is_unrelated := false;
            end if;
        exception
            when others then
                -- If the expression could not be evaluated safely in isolation (e.g. subquery),
                -- fall back to checking whether the constraint text looks like a status-value list.
                if rec.condef ~* '(= any| in \(|''draft''|''published''|''cancelled''|''canceled''|''archived''|''pending''|''completed''|''deleted''|''closed'')' then
                    is_unrelated := false;
                end if;
        end;

        if not is_unrelated then
            execute format('alter table public.events drop constraint %I', rec.conname);
            raise notice 'Dropped allowed-value / conflicting status CHECK constraint: % (%)', rec.conname, rec.condef;
        else
            raise notice 'Preserved unrelated validation CHECK constraint on events.status: % (%)', rec.conname, rec.condef;
        end if;
    end loop;

    -- Normalize NULL or out-of-set rows before enforcing NOT NULL and exact CHECK
    update public.events
    set    status = 'published'
    where  status is null
       or  status not in ('draft', 'published', 'cancelled');

    alter table public.events
        alter column status set default 'published',
        alter column status set not null;

    alter table public.events
        add constraint event_status_check
        check (status in ('draft', 'published', 'cancelled'));
end;
$$;
