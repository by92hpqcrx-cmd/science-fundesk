begin;
-- Teacher-only contact overlay. No anonymous sharing or student-access room endpoint.
create view fd2_workspace_private.fd2c_contact_entries with(security_invoker=true) as
with entries as (
 select s.owner_id teacher_id,x.val,x.ordinality,x.priority from public.fd2_service_workspace s
 cross join lateral (
 select val,ordinality,1 priority from jsonb_array_elements(coalesce(s.source_payload->'legacy','[]')) with ordinality t(val,ordinality)
 union all select val,ordinality,2 from jsonb_array_elements(coalesce(s.source_payload->'previous_v2','[]')) with ordinality t(val,ordinality)
 union all select val,ordinality,3 from jsonb_array_elements(s.edits) with ordinality t(val,ordinality)
 ) x where s.owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and s.kind='contacts'
) select distinct on(teacher_id,val->>'class_code',val->>'entry_date') teacher_id,val->>'class_code' class_code,(val->>'entry_date')::date entry_date,coalesce(val->>'lesson','') lesson,coalesce(val->>'homework','') homework,coalesce(val->>'reminders','') reminders,(val->>'updated_at')::timestamptz updated_at
from entries where val->>'entry_date' ~ '^\d{4}-\d{2}-\d{2}$' and val->>'class_code' ~ '^[A-Za-z0-9_-]{1,40}$'
order by teacher_id,val->>'class_code',val->>'entry_date',priority desc,ordinality desc;
revoke all on fd2_workspace_private.fd2c_contact_entries from public,anon,authenticated,service_role;
create function fd2_workspace_private.fd2c_contact_teacher_get(p_class_code text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid:=auth.uid();
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class_code and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 return jsonb_build_object('token',null,'entries',(select coalesce(jsonb_agg(to_jsonb(e) order by e.entry_date desc),'[]') from (select entry_date,lesson,homework,reminders,updated_at from fd2_workspace_private.fd2c_contact_entries where teacher_id=t and class_code=p_class_code order by entry_date desc limit 100) e));
end $$;
create function fd2_workspace_private.fd2c_contact_teacher_save(p_class_code text,p_entry_date date,p_lesson text,p_homework text,p_reminders text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); old_edits jsonb;
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class_code and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 if p_entry_date is null or length(coalesce(p_lesson,''))>15000 or length(coalesce(p_homework,''))>15000 or length(coalesce(p_reminders,''))>15000 then raise exception '聯絡簿日期或內容長度不符';end if;
 select edits into strict old_edits from public.fd2_service_workspace where owner_id=t and kind='contacts' for update;
 update public.fd2_service_workspace set edits=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(old_edits) x where not(x->>'class_code'=p_class_code and x->>'entry_date'=p_entry_date::text))||jsonb_build_array(jsonb_build_object('class_code',p_class_code,'entry_date',p_entry_date,'lesson',coalesce(p_lesson,''),'homework',coalesce(p_homework,''),'reminders',coalesce(p_reminders,''),'updated_at',clock_timestamp())),revision=revision+1 where owner_id=t and kind='contacts';
 return jsonb_build_object('ok',true);
end $$;
create function public.fd2c_contact_teacher_get(p_class_code text) returns jsonb language sql stable security invoker set search_path='' as $$select fd2_workspace_private.fd2c_contact_teacher_get(p_class_code)$$;
create function public.fd2c_contact_teacher_save(p_class_code text,p_entry_date date,p_lesson text,p_homework text,p_reminders text) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2c_contact_teacher_save(p_class_code,p_entry_date,p_lesson,p_homework,p_reminders)$$;
revoke all on function public.fd2c_contact_teacher_get(text),public.fd2c_contact_teacher_save(text,date,text,text,text),fd2_workspace_private.fd2c_contact_teacher_get(text),fd2_workspace_private.fd2c_contact_teacher_save(text,date,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.fd2c_contact_teacher_get(text),public.fd2c_contact_teacher_save(text,date,text,text,text),fd2_workspace_private.fd2c_contact_teacher_get(text),fd2_workspace_private.fd2c_contact_teacher_save(text,date,text,text,text) to authenticated;
create or replace function public.fd2_classic_features() returns jsonb language sql stable security invoker set search_path='' as $$select case when auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' then jsonb_build_object('role','teacher','features',jsonb_build_object('student_delete',true,'contact',true,'personal',false,'sky',false,'monopoly',false,'teachingImages',false)) else jsonb_build_object('role','disabled','features','{}'::jsonb) end$$;
commit;