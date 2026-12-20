begin;
create schema fd2_workspace_private;
revoke all on schema fd2_workspace_private from public,anon,authenticated,service_role;
grant usage on schema fd2_workspace_private to authenticated;
alter function public.fd2_workspace_index() set schema fd2_workspace_private;
alter function public.fd2_workspace_get(text) set schema fd2_workspace_private;
alter function public.fd2_workspace_patch(text,bigint,jsonb) set schema fd2_workspace_private;
alter function public.fd2_workspace_create_class(text,text,bigint) set schema fd2_workspace_private;
-- Public RPC adapters are SECURITY INVOKER; privileged implementations are non-exposed
-- and each implementation still explicitly checks the designated auth.uid().
create function public.fd2_workspace_index()
returns table(class_code text,revision bigint,student_count integer)
language sql stable security invoker set search_path='' as $$
select * from fd2_workspace_private.fd2_workspace_index()
$$;
create function public.fd2_workspace_get(p_class_code text)
returns table(class_code text,revision bigint,payload jsonb)
language sql stable security invoker set search_path='' as $$
select * from fd2_workspace_private.fd2_workspace_get(p_class_code)
$$;
create function public.fd2_workspace_patch(p_class_code text,p_expected_revision bigint,p_patch jsonb)
returns bigint language sql security invoker set search_path='' as $$
select fd2_workspace_private.fd2_workspace_patch(p_class_code,p_expected_revision,p_patch)
$$;
create function public.fd2_workspace_create_class(p_code text,p_name text,p_expected_shared_revision bigint)
returns bigint language sql security invoker set search_path='' as $$
select fd2_workspace_private.fd2_workspace_create_class(p_code,p_name,p_expected_shared_revision)
$$;
revoke all on function public.fd2_workspace_index(),public.fd2_workspace_get(text),public.fd2_workspace_patch(text,bigint,jsonb),public.fd2_workspace_create_class(text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.fd2_workspace_index(),public.fd2_workspace_get(text),public.fd2_workspace_patch(text,bigint,jsonb),public.fd2_workspace_create_class(text,text,bigint) to authenticated;
commit;
