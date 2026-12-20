-- STAGING PROJECT ONLY: hqkbakpsdxwkelzgorcy
-- Requires original archive already verified. The refreshed snapshot is separate and populated before activation. Never run on V1.
-- Installation creates empty workspace tables; it does NOT activate archived data.
begin;
-- Independent refreshed owner snapshot; previous archive remains untouched.
create table public.fd2_owner_latest_snapshot (
 owner_id uuid not null references auth.users(id),
 source_owner_id uuid not null,
 class_code text not null check(class_code ~ '^[A-Za-z0-9_-]{1,40}$'),
 revision bigint not null check(revision>=0),
 payload jsonb not null,
 sha256 text not null check(sha256=encode(sha256(convert_to(payload::text,'UTF8')),'hex')),
 primary key(owner_id,class_code)
);
alter table public.fd2_owner_latest_snapshot enable row level security;
revoke all on public.fd2_owner_latest_snapshot from public,anon,authenticated,service_role;
create table if not exists public.fd2_workspace_rows (
 owner_id uuid not null references auth.users(id),
 class_code text not null check(class_code ~ '^[A-Za-z0-9_-]{1,40}$'),
 revision bigint not null check(revision >= 0),
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 initial_sha256 text,
 primary key(owner_id,class_code)
);
alter table public.fd2_workspace_rows enable row level security;
revoke all on public.fd2_workspace_rows from public,anon,authenticated,service_role;

-- Admin-only, once per verified archive. Never overwrite active workspace or archive.
create or replace function public.fd2_workspace_activate(p_source_owner uuid,p_expected_rows integer)
returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare v_owner constant uuid := '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'; n integer;
begin
 perform pg_advisory_xact_lock(hashtextextended('fd2-workspace:'||v_owner::text,0));
 if p_source_owner is null or p_expected_rows is null or p_expected_rows<2 then raise exception 'Explicit source UUID and expected row count required'; end if;
 if not exists(select 1 from auth.users where id=v_owner) then raise exception 'Wrong staging project or owner not provisioned'; end if;
 if exists(select 1 from public.fd2_workspace_rows where owner_id=v_owner) then raise exception 'Workspace already activated; no overwrite'; end if;
 select count(*) into n from public.fd2_owner_latest_snapshot where owner_id=v_owner;
 if n<>p_expected_rows then raise exception 'Archive row count mismatch'; end if;
 if (select count(*) from public.fd2_owner_latest_snapshot where owner_id=v_owner and class_code='shared')<>1 then raise exception 'Missing shared settings'; end if;
 if exists(select 1 from public.fd2_owner_latest_snapshot where owner_id=v_owner and
    (source_owner_id is distinct from p_source_owner or sha256 is distinct from encode(sha256(convert_to(payload::text,'UTF8')),'hex') or class_code !~ '^[A-Za-z0-9_-]{1,40}$' or revision<0 or jsonb_typeof(payload) is distinct from 'object'
    or (class_code<>'shared' and jsonb_typeof(payload->'students') is distinct from 'array'))) then raise exception 'Archive integrity, owner or structure mismatch'; end if;
 insert into public.fd2_workspace_rows(owner_id,class_code,revision,payload,initial_sha256)
 select owner_id,class_code,revision,payload,sha256 from public.fd2_owner_latest_snapshot where owner_id=v_owner;
 get diagnostics n=row_count;
 if n<>p_expected_rows or exists(select 1 from public.fd2_workspace_rows w join public.fd2_owner_latest_snapshot a using(owner_id,class_code)
    where w.owner_id=v_owner and (w.payload is distinct from a.payload or w.revision is distinct from a.revision or w.initial_sha256 is distinct from a.sha256)) then raise exception 'Copy verification failed'; end if;
 return n;
end $$;
revoke all on function public.fd2_workspace_activate(uuid,integer) from public,anon,authenticated,service_role;

create or replace function public.fd2_workspace_index()
returns table(class_code text,revision bigint,student_count integer)
language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select w.class_code,w.revision,case when jsonb_typeof(w.payload->'students')='array' then jsonb_array_length(w.payload->'students') else null end from public.fd2_workspace_rows w where w.owner_id=auth.uid() order by w.class_code;
end $$;
create or replace function public.fd2_workspace_get(p_class_code text)
returns table(class_code text,revision bigint,payload jsonb)
language plpgsql stable security definer set search_path=pg_catalog,public as $$
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select w.class_code,w.revision,w.payload from public.fd2_workspace_rows w where w.owner_id=auth.uid() and w.class_code=p_class_code;
end $$;

-- Patch only known top-level teacher fields, preserving all other historical fields.
create or replace function public.fd2_workspace_patch(p_class_code text,p_expected_revision bigint,p_patch jsonb)
returns bigint language plpgsql security definer set search_path=pg_catalog,public as $$
declare next_rev bigint; k text; allowed text[];
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_class_code is null or p_expected_revision is null or p_expected_revision<0 or jsonb_typeof(p_patch) is distinct from 'object' or p_patch='{}'::jsonb then raise exception 'Invalid patch'; end if;
 allowed:=case when p_class_code='shared' then array['classMeta'] else array['students','seats','attendance','points','tasks','results','fd2ProgressNotes'] end;
 for k in select jsonb_object_keys(p_patch) loop
  if not k=any(allowed) then raise exception 'Field not writable: %',k; end if;
  if jsonb_typeof(p_patch->k) is distinct from (case when k in ('classMeta','seats') then 'object' else 'array' end) then raise exception 'Invalid field type: %',k; end if;
 end loop;
 update public.fd2_workspace_rows w set payload=w.payload||p_patch,revision=w.revision+1
 where w.owner_id=auth.uid() and w.class_code=p_class_code and w.revision=p_expected_revision
 returning w.revision into next_rev;
 if not found then raise exception 'Revision conflict or workspace unavailable' using errcode='40001'; end if;
 return next_rev;
end $$;

-- Atomic new-class creation. No destructive deletion, no rollover from V1.
create or replace function public.fd2_workspace_create_class(p_code text,p_name text,p_expected_shared_revision bigint)
returns bigint language plpgsql security definer set search_path=pg_catalog,public as $$
declare v_owner uuid:=auth.uid(); shared_row public.fd2_workspace_rows%rowtype; codes jsonb; meta jsonb;
begin
 if v_owner is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_code is null or p_code !~ '^[A-Za-z0-9_-]{1,40}$' or p_code='shared' or coalesce(length(trim(p_name)),0) not between 1 and 35 or p_expected_shared_revision is null then raise exception 'Invalid class'; end if;
 select * into shared_row from public.fd2_workspace_rows where owner_id=v_owner and class_code='shared' for update;
 if not found or shared_row.revision<>p_expected_shared_revision then raise exception 'Revision conflict or workspace unavailable' using errcode='40001'; end if;
 if exists(select 1 from public.fd2_workspace_rows where owner_id=v_owner and class_code=p_code) or (coalesce(shared_row.payload->'retiredClassCodes','[]'::jsonb) ? p_code) then raise exception 'Class code already used'; end if;
 codes:=shared_row.payload->'classCodes';
 if jsonb_typeof(codes) is distinct from 'array' then
  select coalesce(jsonb_agg(class_code order by class_code),'[]'::jsonb) into codes from public.fd2_workspace_rows where owner_id=v_owner and class_code<>'shared';
 end if;
 if not (codes ? p_code) then codes:=codes||jsonb_build_array(p_code); end if;
 meta:=shared_row.payload->'classMeta';
 if jsonb_typeof(meta) is distinct from 'object' then meta:='{}'::jsonb; end if;
 meta:=meta||jsonb_build_object(p_code,jsonb_build_object('name',trim(p_name),'active',true));
 insert into public.fd2_workspace_rows(owner_id,class_code,revision,payload) values(v_owner,p_code,0,
  '{"students":[],"seats":{"normal":[],"lab":[]},"attendance":[],"points":[],"tasks":[],"results":[]}'::jsonb);
 update public.fd2_workspace_rows set payload=payload||jsonb_build_object('classCodes',codes,'classMeta',meta),revision=revision+1 where owner_id=v_owner and class_code='shared';
 return shared_row.revision+1;
end $$;
revoke all on function public.fd2_workspace_index(),public.fd2_workspace_get(text),public.fd2_workspace_patch(text,bigint,jsonb),public.fd2_workspace_create_class(text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.fd2_workspace_index(),public.fd2_workspace_get(text),public.fd2_workspace_patch(text,bigint,jsonb),public.fd2_workspace_create_class(text,text,bigint) to authenticated;
commit;
