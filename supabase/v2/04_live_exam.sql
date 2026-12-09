-- STAGING ONLY. Separate live pilot from imported historical records.
begin;
create table public.fd2_live_sessions (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 class_code text not null, paper_id bigint not null,
 closes_at timestamptz not null, closed boolean not null default false,
 foreign key(owner_id,paper_id) references public.fd2_exam_papers(owner_id,paper_id)
);
create table public.fd2_live_participants (
 session_id uuid not null references public.fd2_live_sessions(id),
 student_key text not null, token_hash text not null unique,
 primary key(session_id,student_key)
);
create table public.fd2_live_submissions (
 session_id uuid not null, student_key text not null,
 request_id uuid not null unique, answer jsonb not null,
 received_at timestamptz not null default clock_timestamp(),
 primary key(session_id,student_key),
 foreign key(session_id,student_key) references public.fd2_live_participants(session_id,student_key)
);
do $$ declare t text; begin
 foreach t in array array['fd2_live_sessions','fd2_live_participants','fd2_live_submissions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 end loop;
end $$;
-- Pilot provisioning is admin-only until teacher authorization is integrated.
-- Tokens must be independently generated 256-bit random hex strings; store only SHA256.
create function public.fd2_submit(p_token text,p_request uuid,p_answer jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare r record; existing public.fd2_live_submissions%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null or
 jsonb_typeof(p_answer) is distinct from 'object' or octet_length(p_answer::text)>2000000 then
 raise exception 'Invalid submission';
 end if;
 select p.session_id,p.student_key into r from public.fd2_live_participants p
 where p.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex');
 if not found then raise exception 'Invalid credential'; end if;
 -- Serialize only this student's attempts, not the entire class.
 perform 1 from public.fd2_live_participants p where p.session_id=r.session_id and p.student_key=r.student_key for update;
 select * into existing from public.fd2_live_submissions s where s.session_id=r.session_id and s.student_key=r.student_key;
 if found then
 if existing.request_id=p_request and existing.answer=p_answer then
 return jsonb_build_object('accepted',true,'request_id',p_request);
 end if;
 raise exception 'Already submitted';
 end if;
 perform 1 from public.fd2_live_sessions s where s.id=r.session_id and not s.closed and s.closes_at>clock_timestamp() for share;
 if not found then raise exception 'Session closed'; end if;
 insert into public.fd2_live_submissions(session_id,student_key,request_id,answer) values(r.session_id,r.student_key,p_request,p_answer);
 return jsonb_build_object('accepted',true,'request_id',p_request);
end $$;
revoke all on function public.fd2_submit(text,uuid,jsonb) from public,anon,authenticated;
-- Explicit staging administrator grant only after security tests:
-- grant execute on function public.fd2_submit(text,uuid,jsonb) to anon,authenticated;
commit;
