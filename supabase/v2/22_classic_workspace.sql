-- V2 only: classic teacher interface backed by the current workspace, not the older V2 compatibility table.
begin;
create function fd2_workspace_private.fd2_classic_rows(p_class_code text default null)
returns table(class_code text,revision bigint,payload jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select w.class_code,w.revision,w.payload from public.fd2_workspace_rows w where w.owner_id=auth.uid() and (p_class_code is null or w.class_code=p_class_code) order by w.class_code;
end $$;
create function fd2_workspace_private.fd2_classic_save(p_class_code text,p_payload jsonb,p_expected_revision bigint)
returns bigint language plpgsql security definer set search_path='' as $$
declare w public.fd2_workspace_rows%rowtype; merged jsonb; n bigint;
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_class_code is null or p_class_code !~ '^[A-Za-z0-9_-]{1,40}$' or p_class_code in ('v2-sync-probe','v2-pilot-demo') or p_expected_revision is null or p_expected_revision<0 or jsonb_typeof(p_payload) is distinct from 'object' or (p_class_code<>'shared' and jsonb_typeof(p_payload->'students') is distinct from 'array') or pg_column_size(p_payload)>15000000 then raise exception 'Invalid payload'; end if;
 perform pg_advisory_xact_lock(hashtextextended('fd2-classic:'||auth.uid()::text||':'||p_class_code,0));
 select * into w from public.fd2_workspace_rows t where t.owner_id=auth.uid() and t.class_code=p_class_code for update;
 if not found then
  if p_expected_revision<>0 or p_class_code='shared' then raise exception 'Missing workspace' using errcode='40001'; end if;
  if not exists(select 1 from public.fd2_workspace_rows t where t.owner_id=auth.uid() and t.class_code='shared') then raise exception 'Workspace not activated';end if;
  insert into public.fd2_workspace_rows(owner_id,class_code,revision,payload) values(auth.uid(),p_class_code,1,p_payload) on conflict do nothing returning revision into n;
  if n is null then raise exception 'Revision conflict' using errcode='40001';end if;
  return n;
 end if;
 -- Merge top-level keys to retain fields not represented by the old interface, including V2 progress notes.
 merged:=w.payload||p_payload;
 if w.revision=p_expected_revision+1 and merged=w.payload then return w.revision;end if;
 if w.revision<>p_expected_revision then raise exception 'Revision conflict' using errcode='40001';end if;
 update public.fd2_workspace_rows t set payload=merged,revision=t.revision+1 where t.owner_id=auth.uid() and t.class_code=p_class_code returning t.revision into n;
 return n;
end $$;
create function public.fd2_classic_rows(p_class_code text default null)
returns table(class_code text,revision bigint,payload jsonb) language sql stable security invoker set search_path='' as $$select * from fd2_workspace_private.fd2_classic_rows(p_class_code)$$;
create function public.fd2_classic_save(p_class_code text,p_payload jsonb,p_expected_revision bigint)
returns bigint language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2_classic_save(p_class_code,p_payload,p_expected_revision)$$;
create function public.fd2_classic_features()
returns jsonb language sql stable security invoker set search_path='' as $$
 select case when auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then jsonb_build_object('role','teacher','features',jsonb_build_object('student_delete',true,'contact',false,'personal',false,'sky',false,'monopoly',false,'teachingImages',false)) else jsonb_build_object('role','disabled','features','{}'::jsonb) end
$$;
revoke all on function public.fd2_classic_rows(text),public.fd2_classic_save(text,jsonb,bigint),public.fd2_classic_features(),fd2_workspace_private.fd2_classic_rows(text),fd2_workspace_private.fd2_classic_save(text,jsonb,bigint) from public,anon,authenticated,service_role;
grant execute on function public.fd2_classic_rows(text),public.fd2_classic_save(text,jsonb,bigint),public.fd2_classic_features(),fd2_workspace_private.fd2_classic_rows(text),fd2_workspace_private.fd2_classic_save(text,jsonb,bigint) to authenticated;
commit;