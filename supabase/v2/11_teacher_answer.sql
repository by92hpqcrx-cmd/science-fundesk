-- Staging only. Backend must forward the verified teacher JWT, not service-role identity.
begin;
create or replace function public.fd2_teacher_answer(p_session uuid,p_student text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
 if auth.uid() is null or p_session is null or p_student is null then raise exception 'Unauthorized'; end if;
 select jsonb_build_object('request_id',sub.request_id,'received_at',sub.received_at,
 'answer',case when a.request_id is not null then null else sub.answer end,
 'storage',case when a.request_id is not null then jsonb_build_object('object_path',a.object_path,'byte_sha256',a.byte_sha256,'byte_count',a.byte_count,'encoding',a.encoding) else null end)
 into result
 from public.fd2_live_sessions s join public.fd2_live_submissions sub on sub.session_id=s.id
 left join public.fd2_answer_reservations a on a.session_id=sub.session_id and a.student_key=sub.student_key and a.request_id=sub.request_id
 and sub.answer=jsonb_build_object('storage',true,'object_path',a.object_path,'sha256',a.byte_sha256,'bytes',a.byte_count,'encoding',a.encoding)
 where s.id=p_session and s.owner_id=auth.uid() and sub.student_key=p_student;
 if not found then raise exception 'Answer unavailable'; end if;
 return result;
end $$;
revoke all on function public.fd2_teacher_answer(uuid,text) from public,anon,authenticated;
grant execute on function public.fd2_teacher_answer(uuid,text) to authenticated;
commit;
