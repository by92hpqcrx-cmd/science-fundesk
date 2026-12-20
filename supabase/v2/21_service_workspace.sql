-- V2 only (hqkbakpsdxwkelzgorcy). Separate service archive and editing overlay.
begin;
create table public.fd2_service_workspace (
 owner_id uuid not null references auth.users(id),
 kind text not null check(kind in ('contacts','materials','science_history')),
 source_payload jsonb not null check(jsonb_typeof(source_payload)='object'),
 edits jsonb not null default '[]'::jsonb check(jsonb_typeof(edits)='array'),
 revision bigint not null default 0 check(revision>=0),
 primary key(owner_id,kind)
);
alter table public.fd2_service_workspace enable row level security;
revoke all on table public.fd2_service_workspace from public,anon,authenticated,service_role;
create function fd2_workspace_private.fd2_service_get(p_kind text)
returns table(kind text,revision bigint,source_payload jsonb,edits jsonb)
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 return query select s.kind,s.revision,s.source_payload,s.edits from public.fd2_service_workspace s where s.owner_id=auth.uid() and s.kind=p_kind;
end $$;
create function fd2_workspace_private.fd2_service_save(p_kind text,p_revision bigint,p_edits jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_kind is null or p_kind not in ('contacts','materials') or p_revision is null or p_revision<0 or jsonb_typeof(p_edits) is distinct from 'array' or pg_column_size(p_edits)>2000000 then raise exception 'Invalid edits'; end if;
 if exists(select 1 from jsonb_array_elements(p_edits) e where jsonb_typeof(e) is distinct from 'object') then raise exception 'Invalid entries'; end if;
 update public.fd2_service_workspace s set edits=p_edits,revision=s.revision+1 where s.owner_id=auth.uid() and s.kind=p_kind and s.revision=p_revision returning s.revision into n;
 if not found then raise exception 'Revision conflict or data unavailable' using errcode='40001'; end if;
 return n;
end $$;
create function public.fd2_service_get(p_kind text)
returns table(kind text,revision bigint,source_payload jsonb,edits jsonb)
language sql stable security invoker set search_path='' as $$select * from fd2_workspace_private.fd2_service_get(p_kind)$$;
create function public.fd2_service_save(p_kind text,p_revision bigint,p_edits jsonb)
returns bigint language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2_service_save(p_kind,p_revision,p_edits)$$;
revoke all on function fd2_workspace_private.fd2_service_get(text),fd2_workspace_private.fd2_service_save(text,bigint,jsonb),public.fd2_service_get(text),public.fd2_service_save(text,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function fd2_workspace_private.fd2_service_get(text),fd2_workspace_private.fd2_service_save(text,bigint,jsonb),public.fd2_service_get(text),public.fd2_service_save(text,bigint,jsonb) to authenticated;
commit;