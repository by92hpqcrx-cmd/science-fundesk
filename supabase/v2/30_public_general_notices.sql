begin;
-- Only teacher-approved general notices. This is NOT connected to historical,
-- roster, points, private messages or individual-grant data on the read path.
create table fd2_workspace_private.fd2_general_notice_links(
 owner_id uuid not null, class_code text not null,
 read_id uuid not null unique default gen_random_uuid(),
 primary key(owner_id,class_code)
);
create table fd2_workspace_private.fd2_general_notice_entries(
 owner_id uuid not null, class_code text not null, entry_date date not null,
 lesson text not null check(length(lesson)<=2000), exam text not null check(length(exam)<=1000),
 notice text not null check(length(notice)<=2000), revision bigint not null default 1,
 primary key(owner_id,class_code,entry_date),
 foreign key(owner_id,class_code) references fd2_workspace_private.fd2_general_notice_links(owner_id,class_code)
);
alter table fd2_workspace_private.fd2_general_notice_links enable row level security;
alter table fd2_workspace_private.fd2_general_notice_entries enable row level security;
revoke all on fd2_workspace_private.fd2_general_notice_links,fd2_workspace_private.fd2_general_notice_entries from public,anon,authenticated,service_role;
create function fd2_workspace_private.fd2_general_notice_owner(p_class text,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); d date; rev bigint; n bigint; l text; e text; a text;
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 if p_action='state' then
  insert into fd2_workspace_private.fd2_general_notice_links(owner_id,class_code) values(t,p_class) on conflict do nothing;
  return jsonb_build_object('id',(select read_id from fd2_workspace_private.fd2_general_notice_links where owner_id=t and class_code=p_class),'entries',(select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc),'[]') from (select entry_date,revision,lesson,exam,notice from fd2_workspace_private.fd2_general_notice_entries where owner_id=t and class_code=p_class order by entry_date desc limit 100) x));
 elsif p_action='rotate' then
  update fd2_workspace_private.fd2_general_notice_links set read_id=gen_random_uuid() where owner_id=t and class_code=p_class;
  return jsonb_build_object('ok',true);
 elsif p_action='publish' then
  d:=(p_data->>'date')::date;rev:=(p_data->>'revision')::bigint;l:=trim(coalesce(p_data->>'lesson',''));e:=trim(coalesce(p_data->>'exam',''));a:=trim(coalesce(p_data->>'notice',''));
  if d is null or rev is null or rev<0 or length(l)>2000 or length(e)>1000 or length(a)>2000 or l||e||a='' or p_data->>'confirmed_public' is distinct from 'true' then raise exception 'Invalid publication';end if;
  if (l||e||a) ~ 'FunDesk積點|FD表單:|FunDesk班級' then raise exception 'Private record marker rejected';end if;
  if rev=0 then insert into fd2_workspace_private.fd2_general_notice_entries(owner_id,class_code,entry_date,lesson,exam,notice) values(t,p_class,d,l,e,a) on conflict do nothing;
  else update fd2_workspace_private.fd2_general_notice_entries set lesson=l,exam=e,notice=a,revision=revision+1 where owner_id=t and class_code=p_class and entry_date=d and revision=rev;end if;
  get diagnostics n=row_count;if n<>1 then raise exception 'Publication changed; refresh first' using errcode='40001';end if;
  return jsonb_build_object('ok',true);
 elsif p_action='unpublish' then
  d:=(p_data->>'date')::date;rev:=(p_data->>'revision')::bigint;
  delete from fd2_workspace_private.fd2_general_notice_entries where owner_id=t and class_code=p_class and entry_date=d and revision=rev;
  get diagnostics n=row_count;if n<>1 then raise exception 'Publication changed; refresh first' using errcode='40001';end if;
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Invalid action';
end $$;
-- Read-only public endpoint; never accesses other private tables or returns owner or recipient identity.
create function fd2_workspace_private.fd2_general_notice_read(p_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
select case when l.read_id is null then null else jsonb_build_object('class_code',l.class_code,'entries',
 (select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc),'[]') from (select entry_date,lesson,exam,notice from fd2_workspace_private.fd2_general_notice_entries where owner_id=l.owner_id and class_code=l.class_code order by entry_date desc limit 30) x)) end
from (select p_id as id) p left join fd2_workspace_private.fd2_general_notice_links l on l.read_id=p.id
$$;
create function public.fd2_general_notice_owner(p_class text,p_action text,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2_general_notice_owner(p_class,p_action,p_data)$$;
-- Public wrapper may execute but no private schema USAGE is given to anon.
create function public.fd2_general_notice_read(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$select fd2_workspace_private.fd2_general_notice_read(p_id)$$;
revoke all on function public.fd2_general_notice_owner(text,text,jsonb),fd2_workspace_private.fd2_general_notice_owner(text,text,jsonb),public.fd2_general_notice_read(uuid),fd2_workspace_private.fd2_general_notice_read(uuid) from public,anon,authenticated,service_role;
grant execute on function public.fd2_general_notice_owner(text,text,jsonb),fd2_workspace_private.fd2_general_notice_owner(text,text,jsonb) to authenticated;
grant execute on function public.fd2_general_notice_read(uuid) to anon,authenticated;
commit;