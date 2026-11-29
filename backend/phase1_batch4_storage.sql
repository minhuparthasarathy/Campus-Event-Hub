-- Migration: Phase 1 — Batch 4 of 4: Storage Bucket & Hardened Policy Reconciliation
-- Prerequisites: Batches 1, 2, and 3 committed. Submit this batch INDIVIDUALLY
-- in Supabase SQL Editor and verify after execution.
--
-- Scope:
--   1. Inspect all permissive policies on storage.objects for INSERT (WITH CHECK),
--      UPDATE (USING and effective WITH CHECK), DELETE (USING), and ALL (USING and
--      effective WITH CHECK) using structural Kleene 3-valued boolean parsing rather
--      than naive `bucket_id` substring matching.
--   2. Block deployment (RAISE EXCEPTION) if ANY permissive write policy might grant
--      access to 'event-banners' beyond the intended organiser rules (including broad,
--      global, negated `bucket_id <> ...`, OR-bypass, truncation-cast, multi-bucket,
--      or unrecognized permissive event-banners policies).
--   3. Provision/update the 'event-banners' bucket cleanly.
--   4. Drop & recreate ONLY the 4 canonical event-banners policies:
--        - SELECT: public read restricted strictly to bucket_id = 'event-banners'
--        - INSERT: authenticated organisers ONLY (NO broken owner/owner_id check
--          at INSERT time; Supabase Storage sets owner server-side after INSERT)
--        - UPDATE: authenticated organisers who own the object (USING + WITH CHECK)
--        - DELETE: authenticated organisers who own the object (USING)
--   5. Post-create verification by ACTUAL policy expressions (`qual`, `with_check`,
--      `roles`, `cmd`, `permissive`) — never merely policy names.
--
-- Note: PostgreSQL executes a single SQL Editor submission in one transaction.
-- Submitting Batch 4 separately ensures Batches 1-3 stay committed if Batch 4
-- blocks on the storage policy guard.
--
-- Idempotent: Safe to re-run independently in PostgreSQL 15+.

do $$
declare
    has_owner_id         boolean;
    has_owner            boolean;
    owner_id_udt         text;
    owner_udt            text;
    owner_id_cmp         text;
    owner_cmp            text;
    ownership_expr       text;
    rls_enabled          boolean;
    pol                  record;
    canonical_names      text[] := array[
        'Public read access for event banners',
        'Organisers can upload event banners',
        'Organisers can update their own event banners',
        'Organisers can delete their own event banners'
    ];
    blocking_reasons     text := '';
    managed_select_ok    boolean := false;
    managed_insert_ok    boolean := false;
    managed_update_ok    boolean := false;
    managed_delete_ok    boolean := false;
    verify_errors        text := '';

    -- Iterative Kleene 3-valued AST evaluator state (shared across Pass 1 & Pass 2)
    pass_num             int;
    eval_modes           text[] := array[
        'EVENT_BANNERS',
        'OTHER_BUCKETS',
        'STUDENT_IN_EVENT_BANNERS',
        'OTHER_ORGANISER_ROW',
        'ORGANISER_INSERT_NULL_OWNER'
    ];
    v_eval_expr          text;
    v_eval_mode          text;
    v_eval_result        text;
    n_expr               text[];
    n_kind               text[];
    n_left               int[];
    n_right              int[];
    n_val                text[];
    n_idx                int;
    cur                  text;
    clen                 int;
    pos                  int;
    ch                   text;
    prev_ch              text;
    next_ch              text;
    in_sq                boolean;
    sq_esc               boolean;
    in_dq                boolean;
    pd                   int;
    bd                   int;
    case_d               int;
    btw_pending          int;
    match_end            int;
    or_pos               int;
    and_pos              int;
    eq_pos               int;
    eq_count             int;
    lhs                  text;
    rhs                  text;
    atom_side_col        text;
    atom_side_val        text;
    lit_out              text;
    list_inner           text;
    list_items           text[];
    item                 text;
    elem_i               int;
    has_eb               boolean;
    has_other            boolean;
    all_lit_ok           boolean;
    norm                 text;
    lv                   text;
    rv                   text;

    -- Per-policy evaluation results ([1]=EVENT_BANNERS .. [5]=ORGANISER_INSERT_NULL_OWNER)
    q_res                text[];
    wc_res               text[];
    eff_with_check       text;
    is_bypass_only_role  boolean;
begin
    if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
        raise exception 'Batch 4 aborted: storage.objects / storage.buckets do not exist in this database.';
    end if;

    if to_regclass('public.profiles') is null then
        raise exception 'Batch 4 aborted: public.profiles does not exist. Apply base schema before Batch 4.';
    end if;

    -- Pass 1: Pre-flight guard across all existing permissive write policies.
    --         Then upsert event-banners bucket and create the 4 canonical policies.
    -- Pass 2: Post-create verification of RLS and ALL event-banners policies by
    --         actual expressions (qual, with_check, roles, cmd, permissive).
    for pass_num in 1 .. 2 loop
        for pol in
            select policyname, permissive, roles, cmd, qual, with_check
            from   pg_policies
            where  schemaname = 'storage'
              and  tablename  = 'objects'
              and  permissive = 'PERMISSIVE'
              and  (
                       (pass_num = 1 and cmd in ('ALL', 'INSERT', 'UPDATE', 'DELETE'))
                    or (pass_num = 2 and cmd in ('ALL', 'SELECT', 'INSERT', 'UPDATE', 'DELETE'))
                   )
            order  by cmd, policyname
        loop
            -- Skip policies restricted exclusively to SUPERUSER / BYPASSRLS roles.
            -- Public, anon, authenticated, authenticator, and normal roles are always checked.
            select not exists (
                select 1
                from   unnest(pol.roles) as r(rolname)
                left   join pg_roles pr on pr.rolname = r.rolname
                where  r.rolname = 'public'
                   or  not coalesce(pr.rolsuper or pr.rolbypassrls, false)
            ) into is_bypass_only_role;

            if pol.roles is not null and array_length(pol.roles, 1) > 0 and is_bypass_only_role then
                continue;
            end if;

            eff_with_check := case
                when pol.cmd = 'INSERT' then pol.with_check
                when pol.cmd in ('UPDATE', 'ALL') then coalesce(pol.with_check, pol.qual)
                else null
            end;

            q_res  := array['UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN'];
            wc_res := array['UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN', 'UNKNOWN'];

            -- Indices 1..5 evaluate USING (qual) across the 5 modes.
            -- Indices 6..10 evaluate effective WITH CHECK across the 5 modes.
            for elem_i in 1 .. 10 loop
                continue when (elem_i <= 5 and pol.cmd not in ('SELECT', 'UPDATE', 'DELETE', 'ALL'));
                continue when (elem_i >= 6 and pol.cmd not in ('INSERT', 'UPDATE', 'ALL'));
                -- In Pass 1, only modes 1 (EVENT_BANNERS) and 2 (OTHER_BUCKETS) are needed.
                continue when (pass_num = 1 and ((elem_i - 1) % 5) >= 2);

                v_eval_expr := case when elem_i <= 5 then pol.qual else eff_with_check end;
                v_eval_mode := eval_modes[((elem_i - 1) % 5) + 1];

                if v_eval_expr is null or btrim(v_eval_expr) = '' then
                    v_eval_result := 'UNKNOWN';
                else
                    n_expr := array[btrim(v_eval_expr)];
                    n_kind := array[null::text]; n_left := array[0]; n_right := array[0]; n_val := array[null::text];
                    n_idx := 1; v_eval_result := null;

                    while n_idx <= coalesce(array_length(n_expr, 1), 0) loop
                        if array_length(n_expr, 1) > 400 then
                            v_eval_result := 'UNKNOWN';
                            exit;
                        end if;
                        cur := n_expr[n_idx];

                        -- Strip matching outermost parentheses cleanly
                        loop
                            cur := btrim(cur); clen := length(cur);
                            exit when clen < 2 or substr(cur, 1, 1) <> '(' or substr(cur, clen, 1) <> ')';
                            in_sq := false; sq_esc := false; in_dq := false; pd := 0; match_end := 0; pos := 1;
                            while pos <= clen loop
                                ch := substr(cur, pos, 1);
                                if in_sq then
                                    if sq_esc and ch = '\' then pos := pos + 1;
                                    elsif ch = '''' then
                                        if pos < clen and substr(cur, pos + 1, 1) = '''' then pos := pos + 1;
                                        else in_sq := false; sq_esc := false; end if;
                                    end if;
                                elsif in_dq then
                                    if ch = '"' then
                                        if pos < clen and substr(cur, pos + 1, 1) = '"' then pos := pos + 1;
                                        else in_dq := false; end if;
                                    end if;
                                else
                                    if ch = '''' then
                                        in_sq := true;
                                        prev_ch := case when pos > 1 then substr(cur, pos - 1, 1) else '' end;
                                        sq_esc := (lower(prev_ch) = 'e' and (pos <= 2 or substr(cur, pos - 2, 1) !~ '[A-Za-z0-9_$]'));
                                    elsif ch = '"' then in_dq := true;
                                    elsif ch = '(' then pd := pd + 1;
                                    elsif ch = ')' then
                                        pd := pd - 1;
                                        if pd = 0 then match_end := pos; exit; end if;
                                    end if;
                                end if;
                                pos := pos + 1;
                            end loop;
                            exit when match_end <> clen;
                            cur := substr(cur, 2, clen - 2);
                        end loop;

                        -- Locate top-level OR / AND outside quotes, brackets, parens, CASE..END, BETWEEN..AND
                        clen := length(cur);
                        in_sq := false; sq_esc := false; in_dq := false;
                        pd := 0; bd := 0; case_d := 0; btw_pending := 0; or_pos := 0; and_pos := 0;
                        pos := 1;
                        while pos <= clen loop
                            ch := substr(cur, pos, 1);
                            if in_sq then
                                if sq_esc and ch = '\' then pos := pos + 1;
                                elsif ch = '''' then
                                    if pos < clen and substr(cur, pos + 1, 1) = '''' then pos := pos + 1;
                                    else in_sq := false; sq_esc := false; end if;
                                end if;
                            elsif in_dq then
                                if ch = '"' then
                                    if pos < clen and substr(cur, pos + 1, 1) = '"' then pos := pos + 1;
                                    else in_dq := false; end if;
                                end if;
                            else
                                if ch = '''' then
                                    in_sq := true;
                                    prev_ch := case when pos > 1 then substr(cur, pos - 1, 1) else '' end;
                                    sq_esc := (lower(prev_ch) = 'e' and (pos <= 2 or substr(cur, pos - 2, 1) !~ '[A-Za-z0-9_$]'));
                                elsif ch = '"' then in_dq := true;
                                elsif ch = '(' then pd := pd + 1;
                                elsif ch = ')' then pd := greatest(pd - 1, 0);
                                elsif ch = '[' then bd := bd + 1;
                                elsif ch = ']' then bd := greatest(bd - 1, 0);
                                elsif pd = 0 and bd = 0 then
                                    prev_ch := case when pos > 1 then substr(cur, pos - 1, 1) else '' end;
                                    if prev_ch = '' or prev_ch !~ '[A-Za-z0-9_$]' then
                                        if lower(substr(cur, pos, 4)) = 'case' and (pos + 4 > clen or substr(cur, pos + 4, 1) !~ '[A-Za-z0-9_$]') then
                                            case_d := case_d + 1; pos := pos + 3;
                                        elsif lower(substr(cur, pos, 3)) = 'end' and (pos + 3 > clen or substr(cur, pos + 3, 1) !~ '[A-Za-z0-9_$]') then
                                            case_d := greatest(case_d - 1, 0); pos := pos + 2;
                                        elsif case_d = 0 then
                                            if lower(substr(cur, pos, 7)) = 'between' and (pos + 7 > clen or substr(cur, pos + 7, 1) !~ '[A-Za-z0-9_$]') then
                                                btw_pending := btw_pending + 1; pos := pos + 6;
                                            elsif lower(substr(cur, pos, 2)) = 'or' and (pos + 2 > clen or substr(cur, pos + 2, 1) !~ '[A-Za-z0-9_$]') then
                                                if or_pos = 0 then or_pos := pos; end if;
                                                pos := pos + 1;
                                            elsif lower(substr(cur, pos, 3)) = 'and' and (pos + 3 > clen or substr(cur, pos + 3, 1) !~ '[A-Za-z0-9_$]') then
                                                if btw_pending > 0 then btw_pending := btw_pending - 1;
                                                elsif and_pos = 0 then and_pos := pos; end if;
                                                pos := pos + 2;
                                            end if;
                                        end if;
                                    end if;
                                end if;
                            end if;
                            pos := pos + 1;
                        end loop;

                        if or_pos > 0 then
                            n_kind[n_idx] := 'OR';
                            n_expr := array_append(n_expr, btrim(substr(cur, 1, or_pos - 1)));
                            n_kind := array_append(n_kind, null::text); n_left := array_append(n_left, 0); n_right := array_append(n_right, 0); n_val := array_append(n_val, null::text);
                            n_left[n_idx] := array_length(n_expr, 1);
                            n_expr := array_append(n_expr, btrim(substr(cur, or_pos + 2)));
                            n_kind := array_append(n_kind, null::text); n_left := array_append(n_left, 0); n_right := array_append(n_right, 0); n_val := array_append(n_val, null::text);
                            n_right[n_idx] := array_length(n_expr, 1);
                        elsif and_pos > 0 then
                            n_kind[n_idx] := 'AND';
                            n_expr := array_append(n_expr, btrim(substr(cur, 1, and_pos - 1)));
                            n_kind := array_append(n_kind, null::text); n_left := array_append(n_left, 0); n_right := array_append(n_right, 0); n_val := array_append(n_val, null::text);
                            n_left[n_idx] := array_length(n_expr, 1);
                            n_expr := array_append(n_expr, btrim(substr(cur, and_pos + 3)));
                            n_kind := array_append(n_kind, null::text); n_left := array_append(n_left, 0); n_right := array_append(n_right, 0); n_val := array_append(n_val, null::text);
                            n_right[n_idx] := array_length(n_expr, 1);
                        elsif cur ~* '^not(\s|\()' then
                            n_kind[n_idx] := 'NOT';
                            n_expr := array_append(n_expr, btrim(substr(cur, 4)));
                            n_kind := array_append(n_kind, null::text); n_left := array_append(n_left, 0); n_right := array_append(n_right, 0); n_val := array_append(n_val, null::text);
                            n_left[n_idx] := array_length(n_expr, 1);
                        else
                            n_kind[n_idx] := 'ATOM';
                            n_val[n_idx] := 'UNKNOWN';
                            norm := regexp_replace(cur, '\s+', ' ', 'g');

                            if cur ~* '^(true(\s*::\s*boolean)?)$' then
                                n_val[n_idx] := 'TRUE';
                            elsif cur ~* '^(false(\s*::\s*boolean)?)$' then
                                n_val[n_idx] := 'FALSE';
                            elsif norm ~* '^exists\s*\(\s*select\s+1\s+from\s+(public\.)?profiles(\s+(as\s+)?[a-z_][a-z0-9_]*)?\s+where\s+'
                                  and norm !~* '\m(or|union)\M'
                                  and norm ~* 'auth\.uid\(\)'
                                  and norm ~* '([a-z_][a-z0-9_]*\.)?id\s*=\s*\(?auth\.uid\(\)\)?|\(?auth\.uid\(\)\)?\s*=\s*([a-z_][a-z0-9_]*\.)?id'
                                  and norm ~* '([a-z_][a-z0-9_]*\.)?role\s*=\s*''organiser''(\s*::\s*text)?|''organiser''(\s*::\s*text)?\s*=\s*([a-z_][a-z0-9_]*\.)?role' then
                                if v_eval_mode = 'STUDENT_IN_EVENT_BANNERS' then
                                    n_val[n_idx] := 'FALSE';
                                elsif v_eval_mode in ('OTHER_ORGANISER_ROW', 'ORGANISER_INSERT_NULL_OWNER') then
                                    n_val[n_idx] := 'TRUE';
                                end if;
                            elsif norm ~* '^((storage\s*\.\s*)?objects\s*\.\s*)?(owner_id|owner)\s*=\s*\(?auth\.uid\(\)\)?(\s*::\s*text)?$'
                                  or norm ~* '^\(?auth\.uid\(\)\)?(\s*::\s*text)?\s*=\s*((storage\s*\.\s*)?objects\s*\.\s*)?(owner_id|owner)$' then
                                if v_eval_mode in ('OTHER_ORGANISER_ROW', 'ORGANISER_INSERT_NULL_OWNER') then
                                    n_val[n_idx] := 'FALSE';
                                end if;
                            else
                                -- Single standalone '=' check for bucket_id = '...' / bucket_id = ANY (...)
                                in_sq := false; sq_esc := false; in_dq := false; pd := 0; bd := 0;
                                eq_pos := 0; eq_count := 0; pos := 1;
                                while pos <= clen loop
                                    ch := substr(cur, pos, 1);
                                    if in_sq then
                                        if sq_esc and ch = '\' then pos := pos + 1;
                                        elsif ch = '''' then
                                            if pos < clen and substr(cur, pos + 1, 1) = '''' then pos := pos + 1;
                                            else in_sq := false; sq_esc := false; end if;
                                        end if;
                                    elsif in_dq then
                                        if ch = '"' then
                                            if pos < clen and substr(cur, pos + 1, 1) = '"' then pos := pos + 1;
                                            else in_dq := false; end if;
                                        end if;
                                    else
                                        if ch = '''' then
                                            in_sq := true;
                                            prev_ch := case when pos > 1 then substr(cur, pos - 1, 1) else '' end;
                                            sq_esc := (lower(prev_ch) = 'e' and (pos <= 2 or substr(cur, pos - 2, 1) !~ '[A-Za-z0-9_$]'));
                                        elsif ch = '"' then in_dq := true;
                                        elsif ch = '(' then pd := pd + 1;
                                        elsif ch = ')' then pd := greatest(pd - 1, 0);
                                        elsif ch = '[' then bd := bd + 1;
                                        elsif ch = ']' then bd := greatest(bd - 1, 0);
                                        elsif pd = 0 and bd = 0 and ch = '=' then
                                            prev_ch := case when pos > 1 then substr(cur, pos - 1, 1) else '' end;
                                            next_ch := case when pos < clen then substr(cur, pos + 1, 1) else '' end;
                                            if prev_ch !~ '[<>!=~:\+\-\*/@#%&\|\?\$]' and next_ch !~ '[=><~]' then
                                                eq_count := eq_count + 1;
                                                if eq_count = 1 then eq_pos := pos; end if;
                                            end if;
                                        end if;
                                    end if;
                                    pos := pos + 1;
                                end loop;

                                if eq_count = 1 then
                                    lhs := btrim(regexp_replace(btrim(substr(cur, 1, eq_pos - 1)), '^\(([^()]+)\)$', '\1'));
                                    rhs := btrim(regexp_replace(btrim(substr(cur, eq_pos + 1)), '^\(([^()]+)\)$', '\1'));
                                    atom_side_col := null; atom_side_val := null;

                                    if lhs ~ '^(\s*((storage|STORAGE)\s*\.\s*(objects|OBJECTS)|(objects|OBJECTS))\s*\.\s*)?("bucket_id"|[Bb][Uu][Cc][Kk][Ee][Tt]_[Ii][Dd])(\s*::\s*(text|TEXT|character\s+varying|varchar|bpchar))?$'
                                       and lhs !~ '\(\s*\d+\s*\)' then
                                        atom_side_col := 'bucket_id'; atom_side_val := rhs;
                                    elsif rhs ~ '^(\s*((storage|STORAGE)\s*\.\s*(objects|OBJECTS)|(objects|OBJECTS))\s*\.\s*)?("bucket_id"|[Bb][Uu][Cc][Kk][Ee][Tt]_[Ii][Dd])(\s*::\s*(text|TEXT|character\s+varying|varchar|bpchar))?$'
                                       and rhs !~ '\(\s*\d+\s*\)' then
                                        atom_side_col := 'bucket_id'; atom_side_val := lhs;
                                    end if;

                                    if atom_side_col = 'bucket_id' then
                                        atom_side_val := btrim(regexp_replace(atom_side_val, '^\s*\((.+)\)\s*$', '\1'));
                                        if atom_side_val ~* '^''([^'']|'''')*''(\s*::\s*(text|character\s+varying|varchar|bpchar))?$' then
                                            lit_out := replace(regexp_replace(atom_side_val, '^''((?:[^'']|'''')*)''(?:\s*::\s*(?:text|character\s+varying|varchar|bpchar))?$', '\1', 'i'), '''''', '''');
                                            if v_eval_mode = 'OTHER_BUCKETS' then
                                                n_val[n_idx] := case when lit_out = 'event-banners' then 'FALSE' else 'UNKNOWN' end;
                                            else
                                                n_val[n_idx] := case when lit_out = 'event-banners' then 'TRUE' else 'FALSE' end;
                                            end if;
                                        elsif atom_side_val ~* '^any\s*\(\s*array\s*\[(.*)\]\s*(\s*::\s*(text|character\s+varying|varchar)\[\])?\s*\)$' then
                                            list_inner := btrim(regexp_replace(atom_side_val, '^any\s*\(\s*array\s*\[(.*)\]\s*(?:\s*::\s*(?:text|character\s+varying|varchar)\[\])?\s*\)$', '\1', 'i'));
                                            if list_inner = '' then
                                                n_val[n_idx] := 'FALSE';
                                            else
                                                list_items := regexp_split_to_array(list_inner, '\s*,\s*');
                                                all_lit_ok := true; has_eb := false; has_other := false;
                                                foreach item in array list_items loop
                                                    item := btrim(item);
                                                    if item ~* '^''([^'']|'''')*''(\s*::\s*(text|character\s+varying|varchar|bpchar))?$' then
                                                        lit_out := replace(regexp_replace(item, '^''((?:[^'']|'''')*)''(?:\s*::\s*(?:text|character\s+varying|varchar|bpchar))?$', '\1', 'i'), '''''', '''');
                                                        if lit_out = 'event-banners' then has_eb := true; else has_other := true; end if;
                                                    else
                                                        all_lit_ok := false; exit;
                                                    end if;
                                                end loop;
                                                if all_lit_ok then
                                                    if v_eval_mode = 'OTHER_BUCKETS' then
                                                        n_val[n_idx] := case when has_other then 'UNKNOWN' else 'FALSE' end;
                                                    else
                                                        n_val[n_idx] := case when has_eb then 'TRUE' else 'FALSE' end;
                                                    end if;
                                                end if;
                                            end if;
                                        elsif atom_side_val ~* '^any\s*\(\s*''\{([A-Za-z0-9_,\-]*)\}''(\s*::\s*(text|character\s+varying|varchar|bpchar)\[\])?\s*\)$' then
                                            list_inner := regexp_replace(atom_side_val, '^any\s*\(\s*''\{([A-Za-z0-9_,\-]*)\}''(?:\s*::\s*(?:text|character\s+varying|varchar|bpchar)\[\])?\s*\)$', '\1', 'i');
                                            if list_inner = '' then
                                                n_val[n_idx] := 'FALSE';
                                            else
                                                list_items := string_to_array(list_inner, ',');
                                                has_eb := false; has_other := false;
                                                foreach item in array list_items loop
                                                    if item = 'event-banners' then has_eb := true; else has_other := true; end if;
                                                end loop;
                                                if v_eval_mode = 'OTHER_BUCKETS' then
                                                    n_val[n_idx] := case when has_other then 'UNKNOWN' else 'FALSE' end;
                                                else
                                                    n_val[n_idx] := case when has_eb then 'TRUE' else 'FALSE' end;
                                                end if;
                                            end if;
                                        end if;
                                    end if;
                                elsif cur ~* '^(\s*((storage|STORAGE)\s*\.\s*(objects|OBJECTS)|(objects|OBJECTS))\s*\.\s*)?("bucket_id"|[Bb][Uu][Cc][Kk][Ee][Tt]_[Ii][Dd])\s+in\s*\((.*)\)$' then
                                    list_inner := btrim(regexp_replace(cur, '^.+?\s+in\s*\((.*)\)$', '\1', 'is'));
                                    if list_inner = '' then
                                        n_val[n_idx] := 'FALSE';
                                    else
                                        list_items := regexp_split_to_array(list_inner, '\s*,\s*');
                                        all_lit_ok := true; has_eb := false; has_other := false;
                                        foreach item in array list_items loop
                                            item := btrim(item);
                                            if item ~* '^''([^'']|'''')*''(\s*::\s*(text|character\s+varying|varchar|bpchar))?$' then
                                                lit_out := replace(regexp_replace(item, '^''((?:[^'']|'''')*)''(?:\s*::\s*(?:text|character\s+varying|varchar|bpchar))?$', '\1', 'i'), '''''', '''');
                                                if lit_out = 'event-banners' then has_eb := true; else has_other := true; end if;
                                            else
                                                all_lit_ok := false; exit;
                                            end if;
                                        end loop;
                                        if all_lit_ok then
                                            if v_eval_mode = 'OTHER_BUCKETS' then
                                                n_val[n_idx] := case when has_other then 'UNKNOWN' else 'FALSE' end;
                                            else
                                                n_val[n_idx] := case when has_eb then 'TRUE' else 'FALSE' end;
                                            end if;
                                        end if;
                                    end if;
                                end if;
                            end if;
                        end if;
                        n_idx := n_idx + 1;
                    end loop;

                    if v_eval_result is null then
                        for n_idx in reverse array_length(n_expr, 1) .. 1 loop
                            if n_kind[n_idx] = 'NOT' then
                                lv := n_val[n_left[n_idx]];
                                n_val[n_idx] := case when lv = 'TRUE' then 'FALSE' when lv = 'FALSE' then 'TRUE' else 'UNKNOWN' end;
                            elsif n_kind[n_idx] = 'AND' then
                                lv := n_val[n_left[n_idx]]; rv := n_val[n_right[n_idx]];
                                n_val[n_idx] := case when lv = 'FALSE' or rv = 'FALSE' then 'FALSE' when lv = 'TRUE' and rv = 'TRUE' then 'TRUE' else 'UNKNOWN' end;
                            elsif n_kind[n_idx] = 'OR' then
                                lv := n_val[n_left[n_idx]]; rv := n_val[n_right[n_idx]];
                                n_val[n_idx] := case when lv = 'TRUE' or rv = 'TRUE' then 'TRUE' when lv = 'FALSE' and rv = 'FALSE' then 'FALSE' else 'UNKNOWN' end;
                            end if;
                        end loop;
                        v_eval_result := n_val[1];
                    end if;
                end if;

                if elem_i <= 5 then
                    q_res[elem_i] := v_eval_result;
                else
                    wc_res[elem_i - 5] := v_eval_result;
                end if;
            end loop;

            -- [1]=EVENT_BANNERS, [2]=OTHER_BUCKETS, [3]=STUDENT_IN_EVENT_BANNERS,
            -- [4]=OTHER_ORGANISER_ROW, [5]=ORGANISER_INSERT_NULL_OWNER
            if pass_num = 1 then
                if pol.cmd = 'INSERT' then
                    if wc_res[1] <> 'FALSE' and not (pol.policyname = 'Organisers can upload event banners' and wc_res[2] = 'FALSE') then
                        blocking_reasons := blocking_reasons || format(
                            E'\n  - Policy "%s" (cmd=INSERT, roles=%s, with_check=%s)',
                            pol.policyname, pol.roles, coalesce(pol.with_check, '<NULL>')
                        );
                    end if;
                elsif pol.cmd = 'DELETE' then
                    if q_res[1] <> 'FALSE' and not (pol.policyname = 'Organisers can delete their own event banners' and q_res[2] = 'FALSE') then
                        blocking_reasons := blocking_reasons || format(
                            E'\n  - Policy "%s" (cmd=DELETE, roles=%s, using=%s)',
                            pol.policyname, pol.roles, coalesce(pol.qual, '<NULL>')
                        );
                    end if;
                elsif pol.cmd = 'UPDATE' then
                    if (q_res[1] <> 'FALSE' or wc_res[1] <> 'FALSE')
                       and not (
                           pol.policyname = 'Organisers can update their own event banners'
                           and q_res[2] = 'FALSE' and wc_res[2] = 'FALSE'
                       ) then
                        blocking_reasons := blocking_reasons || format(
                            E'\n  - Policy "%s" (cmd=UPDATE, roles=%s, using=%s, with_check=%s)',
                            pol.policyname, pol.roles, coalesce(pol.qual, '<NULL>'), coalesce(pol.with_check, '<inherited USING>')
                        );
                    end if;
                elsif pol.cmd = 'ALL' then
                    if q_res[1] <> 'FALSE' or wc_res[1] <> 'FALSE' then
                        blocking_reasons := blocking_reasons || format(
                            E'\n  - Policy "%s" (cmd=ALL, roles=%s, using=%s, with_check=%s)',
                            pol.policyname, pol.roles, coalesce(pol.qual, '<NULL>'), coalesce(pol.with_check, '<inherited USING>')
                        );
                    end if;
                end if;
            else
                -- Pass 2: verify every created/remaining policy by its actual evaluated expressions
                if pol.cmd = 'SELECT' then
                    if q_res[1] = 'TRUE' and q_res[2] = 'FALSE' and (pol.roles @> array['public']::name[]) then
                        managed_select_ok := true;
                    end if;
                elsif pol.cmd = 'INSERT' then
                    if wc_res[2] = 'FALSE'
                       and wc_res[3] = 'FALSE'
                       and wc_res[5] = 'TRUE'
                       and (pol.roles @> array['authenticated']::name[])
                       and not (pol.roles && array['public', 'anon']::name[]) then
                        managed_insert_ok := true;
                    elsif wc_res[1] <> 'FALSE' then
                        verify_errors := verify_errors || format(E'\n  - Unsafe/non-conforming INSERT policy: %s (%s)', pol.policyname, pol.with_check);
                    end if;
                elsif pol.cmd = 'UPDATE' then
                    if q_res[2] = 'FALSE' and wc_res[2] = 'FALSE'
                       and q_res[3] = 'FALSE' and wc_res[3] = 'FALSE'
                       and q_res[4] = 'FALSE' and wc_res[4] = 'FALSE'
                       and (pol.roles @> array['authenticated']::name[])
                       and not (pol.roles && array['public', 'anon']::name[]) then
                        managed_update_ok := true;
                    elsif q_res[1] <> 'FALSE' or wc_res[1] <> 'FALSE' then
                        verify_errors := verify_errors || format(E'\n  - Unsafe/non-conforming UPDATE policy: %s (using=%s, with_check=%s)', pol.policyname, pol.qual, pol.with_check);
                    end if;
                elsif pol.cmd = 'DELETE' then
                    if q_res[2] = 'FALSE'
                       and q_res[3] = 'FALSE'
                       and q_res[4] = 'FALSE'
                       and (pol.roles @> array['authenticated']::name[])
                       and not (pol.roles && array['public', 'anon']::name[]) then
                        managed_delete_ok := true;
                    elsif q_res[1] <> 'FALSE' then
                        verify_errors := verify_errors || format(E'\n  - Unsafe/non-conforming DELETE policy: %s (using=%s)', pol.policyname, pol.qual);
                    end if;
                elsif pol.cmd = 'ALL' then
                    if q_res[1] <> 'FALSE' or wc_res[1] <> 'FALSE' then
                        verify_errors := verify_errors || format(E'\n  - Unsafe FOR ALL policy touching event-banners: %s (using=%s, with_check=%s)', pol.policyname, pol.qual, pol.with_check);
                    end if;
                end if;
            end if;
        end loop;

        -- Between Pass 1 and Pass 2: abort on guard errors OR provision bucket & policies
        if pass_num = 1 then
            if blocking_reasons <> '' then
                raise exception
                    E'DEPLOYMENT BLOCKED (Batch 4: Storage Policy Guard)\n'
                    'One or more permissive write policies on storage.objects may grant access '
                    'to the event-banners bucket beyond the intended organiser permissions:%\n\n'
                    'Required manual remediation (without disturbing other buckets):\n'
                    '  1. Open Supabase Dashboard -> Storage -> Policies (storage.objects).\n'
                    '  2. For each policy serving another bucket, ensure EVERY required clause\n'
                    '     (INSERT: WITH CHECK; UPDATE/ALL: USING & WITH CHECK; DELETE: USING)\n'
                    '     strictly restricts bucket_id to its intended bucket(s)\n'
                    '     (e.g. bucket_id = ''avatars''), with no OR-bypass or negation like\n'
                    '     bucket_id <> ''private''.\n'
                    '  3. Remove any ad-hoc permissive or FOR ALL policies granting unintended\n'
                    '     access to ''event-banners''.\n'
                    '  4. Re-run Batch 4 alone.',
                    blocking_reasons;
            end if;

            -- Provision / align event-banners bucket
            begin
                insert into storage.buckets (id, name, public, allowed_mime_types)
                values (
                    'event-banners',
                    'event-banners',
                    true,
                    array['image/jpeg', 'image/png', 'image/webp']
                )
                on conflict (id) do update
                set public             = true,
                    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
            exception
                when insufficient_privilege then
                    raise notice 'Insufficient privileges to upsert storage.buckets entry for event-banners; verify bucket settings manually in Storage UI.';
            end;

            -- Detect ownership columns and actual column types on storage.objects
            select exists (
                select 1 from information_schema.columns
                where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id'
            ), (
                select udt_name from information_schema.columns
                where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner_id'
            )
            into has_owner_id, owner_id_udt;

            select exists (
                select 1 from information_schema.columns
                where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner'
            ), (
                select udt_name from information_schema.columns
                where table_schema = 'storage' and table_name = 'objects' and column_name = 'owner'
            )
            into has_owner, owner_udt;

            if has_owner_id then
                owner_id_cmp := case
                    when owner_id_udt = 'uuid' then 'storage.objects.owner_id = auth.uid()'
                    else 'storage.objects.owner_id = auth.uid()::text'
                end;
            end if;

            if has_owner then
                owner_cmp := case
                    when owner_udt = 'uuid' then 'storage.objects.owner = auth.uid()'
                    else 'storage.objects.owner = auth.uid()::text'
                end;
            end if;

            if has_owner_id and has_owner then
                ownership_expr := format(
                    '((storage.objects.owner_id is not null and %s) or (storage.objects.owner_id is null and %s))',
                    owner_id_cmp, owner_cmp
                );
            elsif has_owner_id then
                ownership_expr := owner_id_cmp;
            elsif has_owner then
                ownership_expr := owner_cmp;
            else
                ownership_expr := null;
            end if;

            begin
                foreach lit_out in array canonical_names loop
                    execute format('drop policy if exists %I on storage.objects', lit_out);
                end loop;

                execute
                    'create policy "Public read access for event banners" '
                    'on storage.objects for select to public '
                    'using (bucket_id = ''event-banners'')';

                execute
                    'create policy "Organisers can upload event banners" '
                    'on storage.objects for insert to authenticated '
                    'with check ('
                        'bucket_id = ''event-banners'' '
                        'and exists ('
                            'select 1 from public.profiles as prof '
                            'where prof.id = auth.uid() and prof.role = ''organiser'''
                        ')'
                    ')';

                if ownership_expr is null then
                    raise exception 'Batch 4 aborted: storage.objects has neither owner_id nor owner column to enforce UPDATE/DELETE ownership.';
                end if;

                execute format(
                    'create policy "Organisers can update their own event banners" '
                    'on storage.objects for update to authenticated '
                    'using ('
                        'bucket_id = ''event-banners'' '
                        'and %s '
                        'and exists ('
                            'select 1 from public.profiles as prof '
                            'where prof.id = auth.uid() and prof.role = ''organiser'''
                        ')'
                    ') '
                    'with check ('
                        'bucket_id = ''event-banners'' '
                        'and %s '
                        'and exists ('
                            'select 1 from public.profiles as prof '
                            'where prof.id = auth.uid() and prof.role = ''organiser'''
                        ')'
                    ')',
                    ownership_expr,
                    ownership_expr
                );

                execute format(
                    'create policy "Organisers can delete their own event banners" '
                    'on storage.objects for delete to authenticated '
                    'using ('
                        'bucket_id = ''event-banners'' '
                        'and %s '
                        'and exists ('
                            'select 1 from public.profiles as prof '
                            'where prof.id = auth.uid() and prof.role = ''organiser'''
                        ')'
                    ')',
                    ownership_expr
                );
            exception
                when insufficient_privilege then
                    raise notice 'Insufficient privileges to create/alter storage.objects policies in SQL Editor; verifying existing live expressions next.';
            end;
        end if;
    end loop;

    select c.relrowsecurity
    into   rls_enabled
    from   pg_class c
    join   pg_namespace n on n.oid = c.relnamespace
    where  n.nspname = 'storage' and c.relname = 'objects';

    if not coalesce(rls_enabled, false) then
        verify_errors := verify_errors || E'\n  - Row Level Security is DISABLED on storage.objects.';
    end if;
    if not managed_select_ok then
        verify_errors := verify_errors || E'\n  - Missing/invalid SELECT policy allowing public read strictly on event-banners.';
    end if;
    if not managed_insert_ok then
        verify_errors := verify_errors || E'\n  - Missing/invalid INSERT policy (must restrict to bucket_id = event-banners + authenticated organiser, with NO owner check at INSERT time).';
    end if;
    if not managed_update_ok then
        verify_errors := verify_errors || E'\n  - Missing/invalid UPDATE policy (must restrict both USING and WITH CHECK to event-banners + owner + authenticated organiser).';
    end if;
    if not managed_delete_ok then
        verify_errors := verify_errors || E'\n  - Missing/invalid DELETE policy (must restrict USING to event-banners + owner + authenticated organiser).';
    end if;

    if verify_errors <> '' then
        raise exception 'Batch 4 post-create verification FAILED (actual expression inspection):%', verify_errors;
    end if;

    raise notice 'Batch 4 verified cleanly: all 4 event-banners policies confirmed by actual expressions.';
end;
$$;
