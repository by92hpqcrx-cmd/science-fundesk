-- Staging only; apply after 07.
begin;
create or replace function public.fd2_reserve_answer(p_token text,p_request uuid,p_sha text,p_bytes integer,p_encoding text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r record; a public.fd2_answer_reservations%rowtype; s public.fd2_live_sessions%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' or p_bytes is null or p_bytes not between 1 and 2097152 or p_encoding is null or p_encoding not in ('identity','gzip') then raise exception 'Invalid reservation'; end if;
 select session_id,student_key into r from public.fd2_live_participants where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if not found then raise exception 'Invalid credential'; end if;
 if exists(select 1 from public.fd2_live_submissions where session_id=r.session_id and student_key=r.student_key) then raise exception 'Already submitted'; end if;
 select * into s from public.fd2_live_sessions where id=r.session_id for share;
 if not found or s.closed or s.closes_at<=clock_timestamp() then raise exception 'Session closed'; end if;
 select * into a from public.fd2_answer_reservations where session_id=r.session_id and student_key=r.student_key;
 if found then
 if a.request_id<>p_request or a.byte_sha256<>p_sha or a.byte_count<>p_bytes or a.encoding<>p_encoding then raise exception 'Reservation conflict'; end if;
 else
 insert into public.fd2_answer_reservations(session_id,student_key,request_id,byte_sha256,byte_count,encoding)
 values(r.session_id,r.student_key,p_request,p_sha,p_bytes,p_encoding) returning * into a;
 end if;
 return jsonb_build_object('request_id',a.request_id,'object_path',a.object_path,'byte_sha256',a.byte_sha256,'byte_count',a.byte_count,'encoding',a.encoding);
end $$;
revoke all on function public.fd2_reserve_answer(text,uuid,text,integer,text) from public,anon,authenticated;
grant execute on function public.fd2_reserve_answer(text,uuid,text,integer,text) to service_role;
commit;
