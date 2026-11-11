-- Add the certificate flag while preserving existing certificate_available values.
do $$
begin
    if not exists (
        select 1
        from information_schema.columns
        where table_schema = 'public'
          and table_name = 'events'
          and column_name = 'certificate_provided'
    ) then
        alter table public.events
            add column certificate_provided boolean;

        update public.events
        set certificate_provided = coalesce(certificate_available, false);
    end if;
end;
$$;

update public.events
set certificate_provided = false
where certificate_provided is null;

alter table public.events
    alter column certificate_provided set default false,
    alter column certificate_provided set not null;
