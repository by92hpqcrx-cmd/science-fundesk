begin;
create or replace function fd2_workspace_private.fd2c_contact_teacher_get(p_class_code text)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid:=auth.uid();
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class_code and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 return jsonb_build_object('token',null,'revision',(select revision from public.fd2_service_workspace where owner_id=t and kind='contacts'),'entries',(select coalesce(jsonb_agg(to_jsonb(e) order by e.entry_date desc),'[]') from (select entry_date,lesson,homework,reminders,updated_at from fd2_workspace_private.fd2c_contact_entries where teacher_id=t and class_code=p_class_code order by entry_date desc limit 100) e));
end $$;
create function fd2_workspace_private.fd2c_contact_teacher_save(p_class_code text,p_entry_date date,p_lesson text,p_homework text,p_reminders text,p_expected_revision bigint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); old_edits jsonb; current_revision bigint;
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid or not exists(select 1 from public.fd2_workspace_rows where owner_id=t and class_code=p_class_code and class_code<>'shared') then raise exception 'Not authorized' using errcode='42501';end if;
 if p_entry_date is null or length(coalesce(p_lesson,''))>15000 or length(coalesce(p_homework,''))>15000 or length(coalesce(p_reminders,''))>15000 then raise exception '聯絡簿日期或內容長度不符';end if;
 select edits,revision into strict old_edits,current_revision from public.fd2_service_workspace where owner_id=t and kind='contacts' for update;
 if p_expected_revision is null or current_revision<>p_expected_revision then raise exception '聯絡簿已由其他裝置更新，請重新讀取' using errcode='40001';end if;
 update public.fd2_service_workspace set edits=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(old_edits) x where not(x->>'class_code'=p_class_code and x->>'entry_date'=p_entry_date::text))||jsonb_build_array(jsonb_build_object('class_code',p_class_code,'entry_date',p_entry_date,'lesson',coalesce(p_lesson,''),'homework',coalesce(p_homework,''),'reminders',coalesce(p_reminders,''),'updated_at',clock_timestamp())),revision=revision+1 where owner_id=t and kind='contacts';
 return jsonb_build_object('ok',true);
end $$;
create function public.fd2c_contact_teacher_save(p_class_code text,p_entry_date date,p_lesson text,p_homework text,p_reminders text,p_expected_revision bigint) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2c_contact_teacher_save(p_class_code,p_entry_date,p_lesson,p_homework,p_reminders,p_expected_revision)$$;
revoke all on function public.fd2c_contact_teacher_save(text,date,text,text,text),fd2_workspace_private.fd2c_contact_teacher_save(text,date,text,text,text),public.fd2c_contact_teacher_save(text,date,text,text,text,bigint),fd2_workspace_private.fd2c_contact_teacher_save(text,date,text,text,text,bigint) from public,anon,authenticated,service_role;
grant execute on function public.fd2c_contact_teacher_save(text,date,text,text,text,bigint),fd2_workspace_private.fd2c_contact_teacher_save(text,date,text,text,text,bigint) to authenticated;
commit;