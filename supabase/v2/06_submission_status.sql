-- STAGING ONLY; preserves existing submissions and submit grants.
begin;
create or replace function public.fd2_submit(p_token text,p_request uuid,p_answer jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r record; sess public.fd2_live_sessions%rowtype; existing public.fd2_live_submissions%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null or
 jsonb_typeof(p_answer) is distinct from 'object' or octet_length(p_answer::text)>2000000 then
 raise exception 'Invalid submission';
 end if;
 select p.session_id,p.student_key into r from public.fd2_live_participants p
 where p.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if not found then raise exception 'Invalid credential'; end if;
 select * into existing from public.fd2_live_submissions s where s.session_id=r.session_id and s.student_key=r.student_key;
 if found then
 if existing.request_id=p_request and existing.answer=p_answer then
 return jsonb_build_object('accepted',true,'request_id',p_request);
 end if;
 raise exception 'Already submitted';
 end if;
 select * into sess from public.fd2_live_sessions s where s.id=r.session_id for share;
 if not found or sess.closed or sess.closes_at<=clock_timestamp() then raise exception 'Session closed'; end if;
 insert into public.fd2_live_submissions(session_id,student_key,request_id,answer) values(r.session_id,r.student_key,p_request,p_answer);
 return jsonb_build_object('accepted',true,'request_id',p_request);
end $$;
create or replace function public.fd2_submission_status(p_token text,p_request uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare r record; accepted boolean;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null then raise exception 'Invalid credential'; end if;
 select p.session_id,p.student_key into r from public.fd2_live_participants p
 where p.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for share;
 if not found then raise exception 'Invalid credential'; end if;
 select exists(select 1 from public.fd2_live_submissions s where s.session_id=r.session_id and s.student_key=r.student_key and s.request_id=p_request) into accepted;
 return jsonb_build_object('accepted',accepted,'request_id',p_request);
end $$;
revoke all on function public.fd2_submission_status(text,uuid) from public,anon,authenticated;
-- Explicit staging grant after testing only.
commit;
