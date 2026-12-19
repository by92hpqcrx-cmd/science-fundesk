-- Staging only; requires 15_owner_import.sql.
begin;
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
