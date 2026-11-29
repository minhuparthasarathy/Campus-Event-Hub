-- Migration: Phase 1 — Batch 2 of 4: Notifications Table, Constraints, Index & RLS
-- Prerequisite: Batch 1 committed. Submit this batch INDIVIDUALLY in
-- Supabase SQL Editor and verify before running Batch 3.
--
-- Scope:
--   - Create public.notifications if absent, or reconcile missing columns via
--     ALTER TABLE ADD COLUMN IF NOT EXISTS
--   - Reconcile ONLY allowed-value CHECK constraints governing
--     notifications.notification_type so exact permitted values are
--     ('success', 'warning', 'critical'), preserving unrelated validation CHECK
--     constraints on notification_type
--   - Verify PRIMARY KEY is specifically on the id column (conkey = ARRAY[id_attnum]);
--     inspect NULL and duplicate id rows BEFORE attempting to add the PK, and
--     preserve historical records rather than deleting or overwriting anomalies
--   - Reconcile recipient_id NOT NULL and FKs to public.events(id) /
--     public.profiles(id) ON DELETE CASCADE when no historical NULLs/orphans exist
--   - Create recipient index, replace ALL policies on public.notifications with
--     strict per-recipient policies, apply minimal column grants, add realtime
--
-- Idempotent: Safe to re-run independently in PostgreSQL 15+.

-- 1. Ensure canonical table definition exists when brand new
create table if not exists public.notifications (
    id                uuid        primary key default gen_random_uuid(),
    event_id          uuid        references public.events(id) on delete cascade,
    recipient_id      uuid        not null references public.profiles(id) on delete cascade,
    notification_type text        not null check (notification_type in ('success', 'warning', 'critical')),
    title             text        not null,
    message           text        not null,
    created_at        timestamptz not null default now(),
    dismissed_at      timestamptz,
    read_at           timestamptz
);

-- 2. Reconcile missing columns if public.notifications pre-existed
alter table public.notifications
    add column if not exists id                uuid        default gen_random_uuid(),
    add column if not exists event_id          uuid,
    add column if not exists recipient_id      uuid,
    add column if not exists notification_type text,
    add column if not exists title             text,
    add column if not exists message           text,
    add column if not exists created_at        timestamptz default now(),
    add column if not exists dismissed_at      timestamptz,
    add column if not exists read_at           timestamptz;

alter table public.notifications
    alter column id set default gen_random_uuid();

-- 3. Reconcile constraints cleanly (CHECKs, PK specifically on id, NOT NULLs, FKs)
do $$
declare
    id_attnum             smallint;
    notif_type_attnum     smallint;
    rec                   record;
    inner_expr            text;
    is_unrelated          boolean;
    passes_success        boolean;
    passes_warning        boolean;
    passes_critical       boolean;
    passes_probe          boolean;
    has_pk_on_id          boolean := false;
    null_id_count         bigint  := 0;
    dup_id_group_count    bigint  := 0;
    has_event_fk          boolean := false;
    has_recipient_fk      boolean := false;
    null_recipient_count  bigint  := 0;
    orphan_event_count    bigint  := 0;
    orphan_recipient_cnt  bigint  := 0;
begin
    if to_regclass('public.events') is null or to_regclass('public.profiles') is null then
        raise exception 'Batch 2 aborted: public.events and public.profiles must exist before reconciling public.notifications.';
    end if;

    -- ------------------------------------------------------------------------
    -- 3a. Selective notification_type CHECK reconciliation
    -- ------------------------------------------------------------------------
    select attnum
    into   notif_type_attnum
    from   pg_attribute
    where  attrelid = 'public.notifications'::regclass
      and  attname  = 'notification_type'
      and  not attisdropped;

    for rec in
        select c.conname,
               pg_get_constraintdef(c.oid) as condef
        from   pg_constraint c
        where  c.conrelid              = 'public.notifications'::regclass
          and  c.contype               = 'c'
          and  array_length(c.conkey, 1) = 1
          and  c.conkey[1]             = notif_type_attnum
    loop
        if rec.conname = 'notifications_notification_type_check' then
            execute format('alter table public.notifications drop constraint %I', rec.conname);
            raise notice 'Dropped existing notifications_notification_type_check for exact recreation.';
            continue;
        end if;

        inner_expr := regexp_replace(rec.condef, '\s+NOT\s+VALID\s*$', '', 'i');
        inner_expr := regexp_replace(inner_expr, '^\s*CHECK\s*\((.*)\)\s*$', '\1', 'is');

        is_unrelated := true;
        begin
            execute format(
                'with sample(notification_type) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_success using 'success';

            execute format(
                'with sample(notification_type) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_warning using 'warning';

            execute format(
                'with sample(notification_type) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_critical using 'critical';

            -- Neutral lowercase ASCII 8-char probe (same profile as 'success'/'warning'/'critical')
            execute format(
                'with sample(notification_type) as (values ($1::text)) select coalesce((%s), true) from sample',
                inner_expr
            ) into passes_probe using 'probexyz';

            if not (passes_success and passes_warning and passes_critical and passes_probe) then
                is_unrelated := false;
            end if;
        exception
            when others then
                if rec.condef ~* '(= any| in \(|''success''|''warning''|''critical''|''info''|''error''|''debug''|''alert''|''danger'')' then
                    is_unrelated := false;
                end if;
        end;

        if not is_unrelated then
            execute format('alter table public.notifications drop constraint %I', rec.conname);
            raise notice 'Dropped allowed-value / conflicting notification_type CHECK constraint: % (%)', rec.conname, rec.condef;
        else
            raise notice 'Preserved unrelated validation CHECK constraint on notifications.notification_type: % (%)', rec.conname, rec.condef;
        end if;
    end loop;

    update public.notifications
    set    notification_type = 'warning'
    where  notification_type is null
       or  notification_type not in ('success', 'warning', 'critical');

    update public.notifications set title      = 'Notification' where title      is null;
    update public.notifications set message    = ''             where message    is null;
    update public.notifications set created_at = now()          where created_at is null;

    alter table public.notifications
        alter column notification_type set not null,
        alter column title             set not null,
        alter column message           set not null,
        alter column created_at        set default now(),
        alter column created_at        set not null;

    alter table public.notifications
        add constraint notifications_notification_type_check
        check (notification_type in ('success', 'warning', 'critical'));

    -- ------------------------------------------------------------------------
    -- 3b. PRIMARY KEY strictly on id (inspect NULLs and duplicates BEFORE adding)
    -- ------------------------------------------------------------------------
    select attnum
    into   id_attnum
    from   pg_attribute
    where  attrelid = 'public.notifications'::regclass
      and  attname  = 'id'
      and  not attisdropped;

    -- Inspect NULL and duplicate id anomalies first regardless of current PK state
    select count(*)
    into   null_id_count
    from   public.notifications
    where  id is null;

    select count(*)
    into   dup_id_group_count
    from   (
               select id
               from   public.notifications
               where  id is not null
               group  by id
               having count(*) > 1
           ) dup_ids;

    select exists (
        select 1
        from   pg_constraint c
        where  c.conrelid              = 'public.notifications'::regclass
          and  c.contype               = 'p'
          and  array_length(c.conkey, 1) = 1
          and  c.conkey[1]             = id_attnum
    ) into has_pk_on_id;

    if not has_pk_on_id then
        if null_id_count > 0 or dup_id_group_count > 0 then
            raise notice 'ANOMALY in public.notifications.id: % row(s) with NULL id, % duplicate non-NULL id group(s). '
                         'PRIMARY KEY (id) and SET NOT NULL were NOT added, existing constraints were left intact, and NO historical rows were modified or deleted. '
                         'Resolve NULL / duplicate id rows cleanly, then re-run Batch 2.',
                         null_id_count, dup_id_group_count;
        else
            -- Safe to drop any misplaced PK (on other column(s)) and enforce PK on id
            for rec in
                select c.conname
                from   pg_constraint c
                where  c.conrelid = 'public.notifications'::regclass
                  and  c.contype  = 'p'
            loop
                execute format('alter table public.notifications drop constraint %I', rec.conname);
                raise notice 'Dropped misplaced PRIMARY KEY constraint on public.notifications: %', rec.conname;
            end loop;

            alter table public.notifications
                alter column id set not null,
                add constraint notifications_pkey primary key (id);
        end if;
    end if;

    -- ------------------------------------------------------------------------
    -- 3c. recipient_id NOT NULL (preserve historical rows if NULLs exist)
    -- ------------------------------------------------------------------------
    select count(*)
    into   null_recipient_count
    from   public.notifications
    where  recipient_id is null;

    if null_recipient_count = 0 then
        alter table public.notifications
            alter column recipient_id set not null;
    else
        raise notice 'public.notifications contains % row(s) with NULL recipient_id; NOT NULL not enforced to preserve historical data.', null_recipient_count;
    end if;

    -- ------------------------------------------------------------------------
    -- 3d. Foreign keys (ON DELETE CASCADE) when zero orphan references exist
    -- ------------------------------------------------------------------------
    for rec in
        select c.conname, c.confdeltype
        from   pg_constraint c
        join   pg_attribute local_col
          on   local_col.attrelid = c.conrelid  and local_col.attnum = c.conkey[1]
        join   pg_attribute ref_col
          on   ref_col.attrelid   = c.confrelid and ref_col.attnum   = c.confkey[1]
        where  c.conrelid              = 'public.notifications'::regclass
          and  c.contype               = 'f'
          and  array_length(c.conkey, 1) = 1
          and  local_col.attname       = 'event_id'
          and  c.confrelid             = 'public.events'::regclass
          and  ref_col.attname         = 'id'
    loop
        if rec.confdeltype = 'c' then
            has_event_fk := true;
        else
            execute format('alter table public.notifications drop constraint %I', rec.conname);
        end if;
    end loop;

    if not has_event_fk then
        select count(*)
        into   orphan_event_count
        from   public.notifications n
        left   join public.events   e on e.id = n.event_id
        where  n.event_id is not null
          and  e.id is null;

        if orphan_event_count = 0 then
            alter table public.notifications
                add constraint notifications_event_id_fkey
                foreign key (event_id) references public.events(id) on delete cascade;
        else
            raise notice 'public.notifications contains % row(s) with orphaned event_id; notifications_event_id_fkey skipped to preserve historical data.', orphan_event_count;
        end if;
    end if;

    for rec in
        select c.conname, c.confdeltype
        from   pg_constraint c
        join   pg_attribute local_col
          on   local_col.attrelid = c.conrelid  and local_col.attnum = c.conkey[1]
        join   pg_attribute ref_col
          on   ref_col.attrelid   = c.confrelid and ref_col.attnum   = c.confkey[1]
        where  c.conrelid              = 'public.notifications'::regclass
          and  c.contype               = 'f'
          and  array_length(c.conkey, 1) = 1
          and  local_col.attname       = 'recipient_id'
          and  c.confrelid             = 'public.profiles'::regclass
          and  ref_col.attname         = 'id'
    loop
        if rec.confdeltype = 'c' then
            has_recipient_fk := true;
        else
            execute format('alter table public.notifications drop constraint %I', rec.conname);
        end if;
    end loop;

    if not has_recipient_fk then
        select count(*)
        into   orphan_recipient_cnt
        from   public.notifications n
        left   join public.profiles p on p.id = n.recipient_id
        where  n.recipient_id is not null
          and  p.id is null;

        if orphan_recipient_cnt = 0 then
            alter table public.notifications
                add constraint notifications_recipient_id_fkey
                foreign key (recipient_id) references public.profiles(id) on delete cascade;
        else
            raise notice 'public.notifications contains % row(s) with orphaned recipient_id; notifications_recipient_id_fkey skipped to preserve historical data.', orphan_recipient_cnt;
        end if;
    end if;
end;
$$;

-- 4. Index
create index if not exists notifications_recipient_created_at_idx
    on public.notifications (recipient_id, created_at desc);

-- 5. Strict RLS: inventory & drop ALL existing policies before creating scoped ones
alter table public.notifications enable row level security;

do $$
declare
    pol record;
begin
    for pol in
        select policyname
        from   pg_policies
        where  schemaname = 'public'
          and  tablename  = 'notifications'
    loop
        execute format('drop policy if exists %I on public.notifications', pol.policyname);
    end loop;
end;
$$;

create policy "Recipients can view their notifications"
    on public.notifications
    for select
    to authenticated
    using (auth.uid() = recipient_id);

create policy "Recipients can update their notifications"
    on public.notifications
    for update
    to authenticated
    using  (auth.uid() = recipient_id)
    with check (auth.uid() = recipient_id);

-- Column-level grants: authenticated users may read and update only read_at / dismissed_at
revoke all on table public.notifications from public, anon, authenticated;
grant select                         on table public.notifications to authenticated;
grant update (dismissed_at, read_at) on table public.notifications to authenticated;

-- 6. Realtime publication registration (when present)
do $$
begin
    if exists (
        select 1 from pg_publication where pubname = 'supabase_realtime'
    ) and not exists (
        select 1
        from   pg_publication_tables
        where  pubname    = 'supabase_realtime'
          and  schemaname = 'public'
          and  tablename  = 'notifications'
    ) then
        alter publication supabase_realtime add table public.notifications;
    end if;
end;
$$;
