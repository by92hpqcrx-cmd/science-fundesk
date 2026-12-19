-- FD2 STAGING ONLY. Run in the isolated FD2 Supabase project after 15/17.
-- No V1 tables, historical archives, or existing live submissions are changed.
begin;
do $$ begin
 if to_regclass('public.fd2_owner_import_archive') is null
 or not exists(select 1 from auth.users where id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid)
 then raise exception 'Not the configured FD2 staging project'; end if;
end $$;

create table public.fd2_adaptive_sessions (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id),
 title text not null check(length(title) between 1 and 100),
 question_count integer not null check(question_count between 1 and 100),
 start_level integer not null check(start_level between 1 and 3),
 weights integer[] not null check(cardinality(weights)=3 and weights[1]>=1 and weights[1]<weights[2] and weights[2]<weights[3] and weights[3]<=100),
 bank jsonb not null check(jsonb_typeof(bank)='array'),
 created_at timestamptz not null default clock_timestamp(),
 closes_at timestamptz not null,
 closed boolean not null default false
);
create table public.fd2_adaptive_students (
 session_id uuid not null references public.fd2_adaptive_sessions(id),
 seat text not null check(seat ~ '^[1-9][0-9]{0,2}$'),
 token_hash text not null unique check(token_hash ~ '^[0-9a-f]{64}$'),
 next_level integer not null check(next_level between 1 and 3),
 current_id text,
 history jsonb not null default '[]'::jsonb check(jsonb_typeof(history)='array'),
 received_at timestamptz,
 primary key(session_id,seat)
);
alter table public.fd2_adaptive_sessions enable row level security;
alter table public.fd2_adaptive_students enable row level security;
revoke all on public.fd2_adaptive_sessions,public.fd2_adaptive_students from public,anon,authenticated;

-- Helper results are not exposed as RPCs. All answers are scored on the server.
create function public.fd2_adaptive_summary(p_history jsonb,p_count integer,p_weights integer[])
returns jsonb language sql stable set search_path=pg_catalog as $$
 select jsonb_build_object('asked',jsonb_array_length(p_history),'correct',count(*) filter(where (r->>'correct')::boolean),
 'earned',coalesce(sum((r->>'points')::integer),0),'max',p_count*p_weights[3],
 'percent',round(100.0*coalesce(sum((r->>'points')::integer),0)/(p_count*p_weights[3]),2),
 'fallbacks',count(*) filter(where r->>'requested'<>r->>'level'),
 'byDifficulty',(select jsonb_agg(jsonb_build_object('level',l,'asked',(select count(*) from jsonb_array_elements(p_history) as e(x) where (x->>'level')::integer=l),'correct',(select count(*) from jsonb_array_elements(p_history) as e(x) where (x->>'level')::integer=l and (x->>'correct')::boolean)) order by l) from generate_series(1,3) l))
 from jsonb_array_elements(p_history) e(r);
$$;
revoke all on function public.fd2_adaptive_summary(jsonb,integer,integer[]) from public,anon,authenticated;

create function public.fd2_adaptive_create(p_title text,p_count integer,p_start integer,p_weights integer[],p_bank jsonb,p_seats text[],p_minutes integer)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare sid uuid; q jsonb; n integer; seat_no text; secret text; invites jsonb:='[]'::jsonb; levels integer[]:=array[0,0,0]; lv integer; ans integer;
begin
 if auth.uid() is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Unauthorized'; end if;
 if p_title is null or length(btrim(p_title)) not between 1 and 100 or p_count is null or p_count not between 1 and 100 or p_start is null or p_start not between 1 and 3
 or p_weights is null or array_ndims(p_weights)<>1 or array_lower(p_weights,1)<>1 or cardinality(p_weights)<>3 or array_position(p_weights,null) is not null or not(p_weights[1]>=1 and p_weights[1]<p_weights[2] and p_weights[2]<p_weights[3] and p_weights[3]<=100)
 or p_minutes is null or p_minutes not between 5 and 180 or p_seats is null or array_ndims(p_seats)<>1 or cardinality(p_seats) not between 1 and 100 or array_position(p_seats,null) is not null
 or exists(select 1 from unnest(p_seats) x where x !~ '^[1-9][0-9]{0,2}$') or (select count(distinct x) from unnest(p_seats) x)<>cardinality(p_seats)
 or jsonb_typeof(p_bank) is distinct from 'array' or octet_length(p_bank::text)>2000000 then raise exception 'Invalid exam settings'; end if;
 n:=jsonb_array_length(p_bank);
 if n<p_count or n>2000 then raise exception 'Insufficient question bank'; end if;
 for q in select value from jsonb_array_elements(p_bank) loop
  if jsonb_typeof(q) is distinct from 'object' or jsonb_typeof(q->'id') is distinct from 'string' or length(q->>'id') not between 1 and 200
  or jsonb_typeof(q->'text') is distinct from 'string' or length(btrim(q->>'text')) not between 1 and 3000
  or jsonb_typeof(q->'level') is distinct from 'number' or (q->>'level') !~ '^[123]$'
  or jsonb_typeof(q->'answer') is distinct from 'number' or (q->>'answer') !~ '^[0-3]$'
  or jsonb_typeof(q->'options') is distinct from 'array' then raise exception 'Invalid question'; end if;
  if jsonb_array_length(q->'options') not in (2,3,4) or exists(select 1 from jsonb_array_elements(q->'options') x where jsonb_typeof(x)<>'string' or length(x#>>'{}') not between 1 and 1000) then raise exception 'Invalid options'; end if;
  lv:=(q->>'level')::integer; ans:=(q->>'answer')::integer;
  if ans>=jsonb_array_length(q->'options') then raise exception 'Invalid answer'; end if;
  levels[lv]:=levels[lv]+1;
 end loop;
 if 0=any(levels) or (select count(distinct v->>'id') from jsonb_array_elements(p_bank) e(v))<>n
 or (select count(distinct jsonb_build_array(v->'text',v->'options')) from jsonb_array_elements(p_bank) e(v))<>n then raise exception 'Three difficulty tiers and unique questions required'; end if;
 insert into public.fd2_adaptive_sessions(owner_id,title,question_count,start_level,weights,bank,closes_at)
 values(auth.uid(),btrim(p_title),p_count,p_start,p_weights,p_bank,clock_timestamp()+make_interval(mins=>p_minutes)) returning id into sid;
 foreach seat_no in array p_seats loop
  -- Random, unguessable, distinct per seat; only the hash persists.
  secret:=encode(sha256(convert_to(gen_random_uuid()::text||gen_random_uuid()::text||gen_random_uuid()::text,'UTF8')),'hex');
  insert into public.fd2_adaptive_students(session_id,seat,token_hash,next_level) values(sid,seat_no,encode(sha256(convert_to(secret,'UTF8')),'hex'),p_start);
  invites:=invites||jsonb_build_array(jsonb_build_object('seat',seat_no,'token',secret));
 end loop;
 return jsonb_build_object('id',sid,'invites',invites,'levels',to_jsonb(levels));
end $$;
revoke all on function public.fd2_adaptive_create(text,integer,integer,integer[],jsonb,text[],integer) from public,anon,authenticated;
grant execute on function public.fd2_adaptive_create(text,integer,integer,integer[],jsonb,text[],integer) to authenticated;

-- Each call locks only one participant, so retries cannot score a question twice.
create function public.fd2_adaptive_step(p_token text,p_index integer default null,p_question_id text default null,p_choice integer default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare st public.fd2_adaptive_students%rowtype; sess public.fd2_adaptive_sessions%rowtype; q jsonb; n integer; lv integer; correct boolean; pts integer;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid credential'; end if;
 select * into st from public.fd2_adaptive_students where token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') for update;
 if not found then raise exception 'Invalid credential'; end if;
 select * into sess from public.fd2_adaptive_sessions where id=st.session_id for share;
 n:=jsonb_array_length(st.history);
 if st.received_at is not null then return jsonb_build_object('status','finished','title',sess.title,'seat',st.seat,'summary',public.fd2_adaptive_summary(st.history,sess.question_count,sess.weights)); end if;
 if sess.closed or sess.closes_at<=clock_timestamp() then return jsonb_build_object('status','closed','title',sess.title,'seat',st.seat,'answered',n,'total',sess.question_count); end if;
 -- Old/replayed index returns the current state without grading again.
 if p_index is not null and p_index=n then
  if p_question_id is distinct from st.current_id or st.current_id is null then raise exception 'Invalid question'; end if;
  select v into q from jsonb_array_elements(sess.bank) e(v) where v->>'id'=st.current_id;
  if p_choice is null or p_choice<0 or p_choice>=jsonb_array_length(q->'options') then raise exception 'Invalid choice'; end if;
  lv:=(q->>'level')::integer;correct:=(q->>'answer')::integer=p_choice;pts:=case when correct then sess.weights[lv] else 0 end;
  st.history:=st.history||jsonb_build_array(jsonb_build_object('id',st.current_id,'topic',left(coalesce(q->>'topic',''),120),'unit',left(coalesce(q->>'unit',''),20),'level',lv,'requested',st.next_level,'choice',p_choice,'correct',correct,'points',pts));
  st.next_level:=greatest(1,least(3,lv+case when correct then 1 else -1 end)); st.current_id:=null; n:=n+1;
  if n=sess.question_count then
   update public.fd2_adaptive_students set history=st.history,next_level=st.next_level,current_id=null,received_at=clock_timestamp() where session_id=st.session_id and seat=st.seat;
   return jsonb_build_object('status','finished','title',sess.title,'seat',st.seat,'summary',public.fd2_adaptive_summary(st.history,sess.question_count,sess.weights));
  end if;
 elsif p_index is not null and (p_index<0 or p_index>n) then raise exception 'Invalid sequence'; end if;
 if st.current_id is null then
  select v into q from jsonb_array_elements(sess.bank) e(v)
  where not exists(select 1 from jsonb_array_elements(st.history) h(x) where x->>'id'=v->>'id')
  order by abs((v->>'level')::integer-st.next_level),(v->>'level')::integer,random() limit 1;
  if not found then raise exception 'Question bank exhausted'; end if;
  st.current_id:=q->>'id';
 else select v into q from jsonb_array_elements(sess.bank) e(v) where v->>'id'=st.current_id; end if;
 update public.fd2_adaptive_students set history=st.history,next_level=st.next_level,current_id=st.current_id where session_id=st.session_id and seat=st.seat;
 -- No answer key, level, previous correctness, or another student's data.
 return jsonb_build_object('status','question','title',sess.title,'seat',st.seat,'total',sess.question_count,'question',jsonb_build_object('index',n,'id',st.current_id,'text',q->>'text','options',q->'options'));
end $$;
revoke all on function public.fd2_adaptive_step(text,integer,text,integer) from public,anon,authenticated;
grant execute on function public.fd2_adaptive_step(text,integer,text,integer) to anon,authenticated;

create function public.fd2_adaptive_list()
returns jsonb language sql stable security definer set search_path=pg_catalog as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'title',s.title,'createdAt',s.created_at,'closesAt',s.closes_at,'closed',s.closed or s.closes_at<=clock_timestamp(),'count',s.question_count) order by s.created_at desc),'[]'::jsonb)
 from public.fd2_adaptive_sessions s where s.owner_id=auth.uid() and auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid;
$$;
create function public.fd2_adaptive_results(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare s public.fd2_adaptive_sessions%rowtype;
begin
 select * into s from public.fd2_adaptive_sessions where id=p_session and owner_id=auth.uid() and auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid;
 if not found then raise exception 'Unauthorized'; end if;
 return jsonb_build_object('title',s.title,'count',s.question_count,'closed',s.closed or s.closes_at<=clock_timestamp(),'students',coalesce((select jsonb_agg(jsonb_build_object('seat',st.seat,'answered',jsonb_array_length(st.history),'finished',st.received_at is not null,'summary',case when st.received_at is not null then public.fd2_adaptive_summary(st.history,s.question_count,s.weights) end,'history',case when st.received_at is not null then st.history end) order by st.seat::integer) from public.fd2_adaptive_students st where st.session_id=s.id),'[]'::jsonb));
end $$;
create function public.fd2_adaptive_close(p_session uuid)
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
begin
 update public.fd2_adaptive_sessions set closed=true where id=p_session and owner_id=auth.uid() and auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid;
 if not found then raise exception 'Unauthorized'; end if;
 return true;
end $$;
revoke all on function public.fd2_adaptive_list(),public.fd2_adaptive_results(uuid),public.fd2_adaptive_close(uuid) from public,anon,authenticated;
grant execute on function public.fd2_adaptive_list(),public.fd2_adaptive_results(uuid),public.fd2_adaptive_close(uuid) to authenticated;
commit;
