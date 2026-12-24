-- FunDesk V2 only. Add class/roster metadata to adaptive quizzes, preserving old sessions.
begin;
do $$ begin
 if to_regclass('public.fd2_workspace_rows') is null
 or to_regclass('public.fd2_adaptive_sessions') is null
 or not exists(select 1 from auth.users where id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid)
 then raise exception 'Not the configured V2 project'; end if;
end $$;
alter table public.fd2_adaptive_sessions add column if not exists class_code text, add column if not exists class_name text;
alter table public.fd2_adaptive_students add column if not exists student_id text, add column if not exists student_name text;

-- Roster snapshots are read from the teacher's CURRENT V2 workspace, not V1/import archives.
create or replace function fd2_workspace_private.fd2_adaptive_roster()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare meta jsonb;
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 select payload->'classMeta' into meta from public.fd2_workspace_rows where owner_id=auth.uid() and class_code='shared';
 return coalesce((select jsonb_agg(jsonb_build_object(
  'code',w.class_code,'name',coalesce(nullif(meta->w.class_code->>'name',''),w.class_code),
  'students',coalesce((select jsonb_agg(jsonb_build_object('id',s->>'id','seat',s->>'no','name',s->>'name') order by s->>'no')
    from jsonb_array_elements(case when jsonb_typeof(w.payload->'students')='array' then w.payload->'students' else '[]'::jsonb end) s),'[]'::jsonb))
  order by w.class_code) from public.fd2_workspace_rows w
  where w.owner_id=auth.uid() and w.class_code not in ('shared','v2-sync-probe','v2-pilot-demo')
  and coalesce(meta->w.class_code->>'active','true')<>'false'),'[]'::jsonb);
end $$;

-- Validate selected stable IDs against the saved class roster; the server derives seats and snapshots names.
create or replace function fd2_workspace_private.fd2_adaptive_create_class(
 p_title text,p_count integer,p_start integer,p_weights integer[],p_bank jsonb,
 p_class_code text,p_student_ids text[],p_minutes integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare roster jsonb; meta jsonb; class_label text; ids text[]; seats text[]; created jsonb; sid uuid;
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501'; end if;
 if p_class_code is null or p_class_code in ('shared','v2-sync-probe','v2-pilot-demo')
 or p_student_ids is null or array_ndims(p_student_ids) is distinct from 1
 or cardinality(p_student_ids) not between 1 and 100 or array_position(p_student_ids,null) is not null
 or (select count(distinct x) from unnest(p_student_ids) x)<>cardinality(p_student_ids)
 then raise exception 'Invalid class or student selection'; end if;
 select payload->'classMeta' into meta from public.fd2_workspace_rows where owner_id=auth.uid() and class_code='shared' for share;
 if not found or coalesce(meta->p_class_code->>'active','true')='false' then raise exception 'Class unavailable'; end if;
 select payload->'students' into roster from public.fd2_workspace_rows where owner_id=auth.uid() and class_code=p_class_code for share;
 if not found or jsonb_typeof(roster) is distinct from 'array' then raise exception 'Class roster unavailable'; end if;
 if exists(select 1 from jsonb_array_elements(roster) x where x->>'id'=any(p_student_ids) and
  (coalesce(x->>'no','') !~ '^[1-9][0-9]{0,2}$' or coalesce(x->>'name','')='')) then raise exception 'Invalid roster seat or name'; end if;
 select array_agg(x->>'id' order by (x->>'no')::integer),array_agg(x->>'no' order by (x->>'no')::integer)
 into ids,seats from jsonb_array_elements(roster) x where x->>'id'=any(p_student_ids);
 if cardinality(ids) is distinct from cardinality(p_student_ids) or (select count(distinct x) from unnest(ids) x)<>cardinality(p_student_ids)
 or (select count(distinct x) from unnest(seats) x)<>cardinality(p_student_ids)
 then raise exception 'Roster changed; refresh class roster'; end if;
 class_label:=coalesce(nullif(meta->p_class_code->>'name',''),p_class_code);
 created:=public.fd2_adaptive_create(p_title,p_count,p_start,p_weights,p_bank,seats,p_minutes);
 sid:=(created->>'id')::uuid;
 update public.fd2_adaptive_sessions set class_code=p_class_code,class_name=class_label where id=sid and owner_id=auth.uid();
 update public.fd2_adaptive_students st set student_id=x->>'id',student_name=x->>'name'
 from jsonb_array_elements(roster) x where st.session_id=sid and x->>'id'=any(ids) and st.seat=x->>'no';
 return created||jsonb_build_object('classCode',p_class_code,'className',class_label,'invites',
  (select jsonb_agg(i||jsonb_build_object('studentId',st.student_id,'studentName',st.student_name) order by st.seat::integer)
  from jsonb_array_elements(created->'invites') i join public.fd2_adaptive_students st on st.session_id=sid and st.seat=i->>'seat'));
end $$;
create or replace function fd2_workspace_private.fd2_adaptive_class_list()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(r||jsonb_build_object('classCode',s.class_code,'className',s.class_name) order by s.created_at desc),'[]'::jsonb)
 from jsonb_array_elements(public.fd2_adaptive_list()) r
 join public.fd2_adaptive_sessions s on s.id=(r->>'id')::uuid and s.owner_id=auth.uid();
$$;
create or replace function fd2_workspace_private.fd2_adaptive_class_results(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; sess public.fd2_adaptive_sessions%rowtype;
begin
 result:=public.fd2_adaptive_results(p_session); -- existing owner check
 select * into sess from public.fd2_adaptive_sessions where id=p_session and owner_id=auth.uid();
 if not found then raise exception 'Not authorized' using errcode='42501'; end if;
 return result||jsonb_build_object('classCode',sess.class_code,'className',sess.class_name,'students',
  coalesce((select jsonb_agg(r||jsonb_build_object('studentId',st.student_id,'studentName',st.student_name) order by st.seat::integer)
   from jsonb_array_elements(result->'students') r join public.fd2_adaptive_students st on st.session_id=p_session and st.seat=r->>'seat'),'[]'::jsonb));
end $$;

-- Public invoker entry points; restricted definer implementation in the existing private schema.
create or replace function public.fd2_adaptive_roster() returns jsonb language sql stable security invoker set search_path='' as $$ select fd2_workspace_private.fd2_adaptive_roster() $$;
create or replace function public.fd2_adaptive_create_class(p_title text,p_count integer,p_start integer,p_weights integer[],p_bank jsonb,p_class_code text,p_student_ids text[],p_minutes integer)
returns jsonb language sql security invoker set search_path='' as $$ select fd2_workspace_private.fd2_adaptive_create_class(p_title,p_count,p_start,p_weights,p_bank,p_class_code,p_student_ids,p_minutes) $$;
create or replace function public.fd2_adaptive_class_list() returns jsonb language sql stable security invoker set search_path='' as $$ select fd2_workspace_private.fd2_adaptive_class_list() $$;
create or replace function public.fd2_adaptive_class_results(p_session uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select fd2_workspace_private.fd2_adaptive_class_results(p_session) $$;
revoke all on function public.fd2_adaptive_roster(), public.fd2_adaptive_create_class(text,integer,integer,integer[],jsonb,text,text[],integer),public.fd2_adaptive_class_list(),public.fd2_adaptive_class_results(uuid),
 fd2_workspace_private.fd2_adaptive_roster(),fd2_workspace_private.fd2_adaptive_create_class(text,integer,integer,integer[],jsonb,text,text[],integer),fd2_workspace_private.fd2_adaptive_class_list(),fd2_workspace_private.fd2_adaptive_class_results(uuid) from public,anon,authenticated,service_role;
grant execute on function public.fd2_adaptive_roster(),public.fd2_adaptive_create_class(text,integer,integer,integer[],jsonb,text,text[],integer),public.fd2_adaptive_class_list(),public.fd2_adaptive_class_results(uuid),
 fd2_workspace_private.fd2_adaptive_roster(),fd2_workspace_private.fd2_adaptive_create_class(text,integer,integer,integer[],jsonb,text,text[],integer),fd2_workspace_private.fd2_adaptive_class_list(),fd2_workspace_private.fd2_adaptive_class_results(uuid) to authenticated;
commit;
