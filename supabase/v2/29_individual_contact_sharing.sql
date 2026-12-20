begin;
-- Independent, explicitly published contact notices. Never expose classroom records.
create table fd2_workspace_private.fd2_contact_publications(
 owner_id uuid not null, class_code text not null, entry_date date not null,
 lesson text not null check(length(lesson)<=2000),
 exam text not null check(length(exam)<=1000),
 notice text not null check(length(notice)<=2000),
 revision bigint not null default 1, updated_at timestamptz not null default now(),
 primary key(owner_id,class_code,entry_date)
);
create table fd2_workspace_private.fd2_contact_grants(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null, class_code text not null,
 recipient_email text not null check(length(recipient_email)<=254), recipient_role text not null check(recipient_role in('student','homeroom')),
 recipient_uid uuid, expires_at timestamptz not null, revoked_at timestamptz, created_at timestamptz not null default now()
);
create index fd2_contact_grants_class_idx on fd2_workspace_private.fd2_contact_grants(owner_id,class_code);
create table fd2_workspace_private.fd2_contact_messages(
 id uuid primary key default gen_random_uuid(), grant_id uuid not null references fd2_workspace_private.fd2_contact_grants(id),
 author_role text not null check(author_role in('subject','homeroom')), message text not null check(length(message) between 1 and 1000),
 created_at timestamptz not null default now()
);
create index fd2_contact_messages_grant_idx on fd2_workspace_private.fd2_contact_messages(grant_id,created_at);
alter table fd2_workspace_private.fd2_contact_publications enable row level security;
alter table fd2_workspace_private.fd2_contact_grants enable row level security;
alter table fd2_workspace_private.fd2_contact_messages enable row level security;
revoke all on fd2_workspace_private.fd2_contact_publications,fd2_workspace_private.fd2_contact_grants,fd2_workspace_private.fd2_contact_messages from public,anon,authenticated,service_role;

create function fd2_workspace_private.fd2_contact_owner(p_class text,p_action text,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); g fd2_workspace_private.fd2_contact_grants%rowtype; d date; email text; r text; msg text; rev bigint; n bigint;
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 if p_action='state' then
  return jsonb_build_object(
   'grants',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc),'[]') from (select id,recipient_email,recipient_role,expires_at,revoked_at,created_at,(recipient_uid is not null) as accepted from fd2_workspace_private.fd2_contact_grants where owner_id=t and class_code=p_class order by created_at desc limit 300) x),
   'publications',(select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc),'[]') from (select entry_date,lesson,exam,notice,revision,updated_at from fd2_workspace_private.fd2_contact_publications where owner_id=t and class_code=p_class order by entry_date desc limit 100) x),
   'messages',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at),'[]') from (select m.id,m.grant_id,m.author_role,m.message,m.created_at from fd2_workspace_private.fd2_contact_messages m join fd2_workspace_private.fd2_contact_grants v on v.id=m.grant_id where v.owner_id=t and v.class_code=p_class order by m.created_at desc limit 300) x));
 elsif p_action='invite' then
  email:=lower(trim(coalesce(p_data->>'email','')));r:=p_data->>'role';
  if length(email)>254 or email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' or r is null or r not in('student','homeroom') then raise exception 'Invalid invitation';end if;
  if (select count(*) from fd2_workspace_private.fd2_contact_grants where owner_id=t and class_code=p_class and revoked_at is null and expires_at>now())>=100 then raise exception 'Maximum 100 active invitations';end if;
  insert into fd2_workspace_private.fd2_contact_grants(owner_id,class_code,recipient_email,recipient_role,expires_at) values(t,p_class,email,r,now()+interval '90 days') returning * into g;
  return jsonb_build_object('id',g.id);
 elsif p_action='publish' then
  d:=(p_data->>'date')::date; rev:=(p_data->>'revision')::bigint;
  if d is null or rev is null or rev<0 or length(coalesce(p_data->>'lesson',''))>2000 or length(coalesce(p_data->>'exam',''))>1000 or length(coalesce(p_data->>'notice',''))>2000 or trim(coalesce(p_data->>'lesson','')||coalesce(p_data->>'exam','')||coalesce(p_data->>'notice',''))='' then raise exception 'Invalid publication'; end if;
  if rev=0 then
   insert into fd2_workspace_private.fd2_contact_publications(owner_id,class_code,entry_date,lesson,exam,notice) values(t,p_class,d,coalesce(p_data->>'lesson',''),coalesce(p_data->>'exam',''),coalesce(p_data->>'notice','')) on conflict do nothing;
  else
   update fd2_workspace_private.fd2_contact_publications set lesson=coalesce(p_data->>'lesson',''),exam=coalesce(p_data->>'exam',''),notice=coalesce(p_data->>'notice',''),revision=revision+1,updated_at=clock_timestamp() where owner_id=t and class_code=p_class and entry_date=d and revision=rev;
  end if;
  get diagnostics n=row_count;if n<>1 then raise exception 'Publication changed; refresh first' using errcode='40001';end if;
  return jsonb_build_object('ok',true);
 elsif p_action='unpublish' then
  d:=(p_data->>'date')::date; rev:=(p_data->>'revision')::bigint;
  delete from fd2_workspace_private.fd2_contact_publications where owner_id=t and class_code=p_class and entry_date=d and revision=rev;
  get diagnostics n=row_count;if n<>1 then raise exception 'Publication changed; refresh first' using errcode='40001';end if;return jsonb_build_object('ok',true);
 elsif p_action in('revoke','message') then
  select * into g from fd2_workspace_private.fd2_contact_grants where id=(p_data->>'id')::uuid and owner_id=t and class_code=p_class for update;
  if not found then raise exception 'Not authorized' using errcode='42501';end if;
  if p_action='revoke' then
   update fd2_workspace_private.fd2_contact_grants set revoked_at=coalesce(revoked_at,now()) where id=g.id;return jsonb_build_object('ok',true);
  end if;
  msg:=trim(coalesce(p_data->>'message',''));
  if g.recipient_role<>'homeroom' or g.revoked_at is not null or g.expires_at<=now() or length(msg) not between 1 and 1000 then raise exception 'Invalid message';end if;
  insert into fd2_workspace_private.fd2_contact_messages(grant_id,author_role,message) values(g.id,'subject',msg);
  return jsonb_build_object('ok',true);
 end if;
 raise exception 'Invalid action';
end $$;
create function fd2_workspace_private.fd2_contact_recipient(p_id uuid,p_action text,p_message text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); g fd2_workspace_private.fd2_contact_grants%rowtype; email text;
begin
 if u is null then raise exception 'Not authorized' using errcode='42501';end if;
 select lower(trim(a.email)) into email from auth.users a where a.id=u and a.email_confirmed_at is not null and a.deleted_at is null;
 if email is null then raise exception 'Not authorized' using errcode='42501';end if;
 select * into g from fd2_workspace_private.fd2_contact_grants where id=p_id and recipient_email=email and revoked_at is null and expires_at>now() and (recipient_uid is null or recipient_uid=u) for update;
 if not found or not exists(select 1 from public.fd2_workspace_rows where owner_id=g.owner_id and class_code=g.class_code and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 if g.recipient_uid is null then update fd2_workspace_private.fd2_contact_grants set recipient_uid=u where id=g.id;end if;
 if p_action='read' then
   return jsonb_build_object('class_code',g.class_code,'role',g.recipient_role,'expires_at',g.expires_at,
   'entries',(select coalesce(jsonb_agg(to_jsonb(x) order by x.entry_date desc),'[]') from (select entry_date,lesson,exam,notice from fd2_workspace_private.fd2_contact_publications where owner_id=g.owner_id and class_code=g.class_code order by entry_date desc limit 30) x),
   'messages',case when g.recipient_role='homeroom' then (select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at),'[]') from (select author_role,message,created_at from fd2_workspace_private.fd2_contact_messages where grant_id=g.id order by created_at desc limit 100) x) else '[]'::jsonb end);
 elsif p_action='message' and g.recipient_role='homeroom' then
   if length(trim(coalesce(p_message,''))) not between 1 and 1000 then raise exception 'Invalid message';end if;
   insert into fd2_workspace_private.fd2_contact_messages(grant_id,author_role,message) values(g.id,'homeroom',trim(p_message));
   return jsonb_build_object('ok',true);
 end if;
 raise exception 'Not authorized' using errcode='42501';
end $$;
create function public.fd2_contact_owner(p_class text,p_action text,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2_contact_owner(p_class,p_action,p_data)$$;
create function public.fd2_contact_recipient(p_id uuid,p_action text,p_message text) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2_contact_recipient(p_id,p_action,p_message)$$;
revoke all on function public.fd2_contact_owner(text,text,jsonb),public.fd2_contact_recipient(uuid,text,text),fd2_workspace_private.fd2_contact_owner(text,text,jsonb),fd2_workspace_private.fd2_contact_recipient(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.fd2_contact_owner(text,text,jsonb),public.fd2_contact_recipient(uuid,text,text),fd2_workspace_private.fd2_contact_owner(text,text,jsonb),fd2_workspace_private.fd2_contact_recipient(uuid,text,text) to authenticated;
commit;