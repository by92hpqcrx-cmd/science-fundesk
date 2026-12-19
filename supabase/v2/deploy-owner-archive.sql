-- Staging project hqkbakpsdxwkelzgorcy ONLY. Never run in production.
-- Installs archive and inventory together; does not import or overwrite data.
begin;
-- Staging only. Archive first; does not activate legacy UI or replace existing records.

create table if not exists public.fd2_owner_import_archive (
 owner_id uuid not null references auth.users(id),
 source_owner_id uuid not null,
 class_code text not null,
 revision bigint not null,
 payload jsonb not null,
 sha256 text not null,
 primary key(owner_id,class_code),
 check (sha256=encode(sha256(convert_to(payload::text,'UTF8')),'hex'))
);
alter table public.fd2_owner_import_archive enable row level security;
revoke all on public.fd2_owner_import_archive from public,anon,authenticated;
create or replace function public.fd2_import_owner_backup(p_backup jsonb)
returns bigint language plpgsql security invoker set search_path=pg_catalog,public as $$
declare target constant uuid := '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'; n bigint;
begin
 if p_backup->>'format' is distinct from 'fundesk-owner-backup-v1'
 or jsonb_typeof(p_backup->'rows') is distinct from 'array'
 or coalesce((p_backup->>'row_count')::bigint,-1) <> jsonb_array_length(p_backup->'rows')
 or jsonb_array_length(p_backup->'rows')=0 then raise exception 'Invalid backup'; end if;
 if exists(select 1 from public.fd2_owner_import_archive where owner_id=target) then raise exception 'Archive already exists; no overwrite'; end if;
 insert into public.fd2_owner_import_archive(owner_id,source_owner_id,class_code,revision,payload,sha256)
 select target,(p_backup->>'owner_id')::uuid,r.class_code,r.revision,r.payload,r.sha256
 from jsonb_to_recordset(p_backup->'rows') as r(class_code text,revision bigint,payload jsonb,sha256 text);
 get diagnostics n=row_count;
 return n;
end $$;
revoke all on function public.fd2_import_owner_backup(jsonb) from public,anon,authenticated,service_role;


-- Staging only; requires 15_owner_import.sql.

create or replace function public.fd2_owner_archive_inventory()
returns table(class_code text, revision bigint, payload_bytes integer, sha256 text)
language sql stable security definer set search_path=pg_catalog,public
as $$
 select a.class_code,a.revision,octet_length(a.payload::text),a.sha256
 from public.fd2_owner_import_archive a
 where a.owner_id=auth.uid()
 and auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid
 order by a.class_code
$$;
revoke all on function public.fd2_owner_archive_inventory() from public,anon,authenticated;
grant execute on function public.fd2_owner_archive_inventory() to authenticated;

commit;
