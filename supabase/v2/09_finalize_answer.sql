-- Trusted backend must verify actual object bytes and decoded JSON before calling.
begin;
create or replace function public.fd2_finalize_answer(p_token text,p_request uuid,p_sha text,p_bytes integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r record; a public.fd2_answer_reservations%rowtype; s public.fd2_live_sessions%rowtype; e public.fd2_live_submissions%rowtype; marker jsonb;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null or p_sha is null or p_bytes is null then raise exception 'Invalid request'; end if;
 select session_id,student_key into r from public.fd2_live_participants where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if not found then raise exception 'Invalid credential'; end if;
 select * into a from public.fd2_answer_reservations where session_id=r.session_id and student_key=r.student_key;
 if not found or a.request_id<>p_request or a.byte_sha256<>p_sha or a.byte_count<>p_bytes then raise exception 'Reservation mismatch'; end if;
 marker:=jsonb_build_object('storage',true,'object_path',a.object_path,'sha256',a.byte_sha256,'bytes',a.byte_count,'encoding',a.encoding);
 select * into e from public.fd2_live_submissions where session_id=r.session_id and student_key=r.student_key;
 if found then
 if e.request_id=p_request and e.answer=marker then return jsonb_build_object('accepted',true,'request_id',p_request); end if;
 raise exception 'Already submitted';
 end if;
 select * into s from public.fd2_live_sessions where id=r.session_id for share;
 if not found or s.closed or s.closes_at<=clock_timestamp() then raise exception 'Session closed'; end if;
 if not exists(select 1 from storage.objects where bucket_id='fd2-private-answers' and name=a.object_path::text) then raise exception 'Missing object'; end if;
 insert into public.fd2_live_submissions(session_id,student_key,request_id,answer) values(r.session_id,r.student_key,p_request,marker);
 return jsonb_build_object('accepted',true,'request_id',p_request);
end $$;
revoke all on function public.fd2_finalize_answer(text,uuid,text,integer) from public,anon,authenticated;
grant execute on function public.fd2_finalize_answer(text,uuid,text,integer) to service_role;
commit;
