-- Run only in the isolated staging SQL editor AFTER 18_adaptive_exam.sql.
-- Synthetic roster and question bank; transaction rolls back all inserted rows.
begin;
do $$
declare b jsonb; created jsonb; sid uuid; a text; btoken text; result jsonb; q jsonb; next_result jsonb; s jsonb; i integer; seq integer[]:=array[0,1,1,0,0];
begin
 perform set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
 if has_table_privilege('anon','public.fd2_adaptive_sessions','select') or has_table_privilege('anon','public.fd2_adaptive_students','select')
 or has_table_privilege('authenticated','public.fd2_adaptive_sessions','select') or has_table_privilege('authenticated','public.fd2_adaptive_students','select')
 or has_function_privilege('anon','public.fd2_adaptive_create(text,integer,integer,integer[],jsonb,text[],integer)','execute')
 or has_function_privilege('anon','public.fd2_adaptive_results(uuid)','execute') then raise exception 'Unsafe permissions'; end if;
 select jsonb_agg(jsonb_build_object('id','synthetic-'||g.n,'text','Synthetic question '||g.n,'options',jsonb_build_array('yes','no'),'answer',0,'level',1+(g.n%3))) into b from generate_series(1,30) g(n);
 created:=public.fd2_adaptive_create('FD2 synthetic adaptive smoke',5,3,array[1,3,5],b,array['1','2'],30);
 sid:=(created->>'id')::uuid;a:=created->'invites'->0->>'token';btoken:=created->'invites'->1->>'token';
 if a=btoken then raise exception 'Duplicate credential'; end if;
 -- No teacher identity is needed by a student; the secret identifies exactly one seat.
 perform set_config('request.jwt.claim.sub','',true);
 perform set_config('request.jwt.claims','{}',true);
 result:=public.fd2_adaptive_step(a);
 if result->'question' ? 'answer' or result->'question' ? 'level' or result->>'seat'<>'1' then raise exception 'Question leak'; end if;
 for i in 1..5 loop
  q:=result->'question';
  if (q->>'index')::integer<>i-1 then raise exception 'Wrong sequence';end if;
  result:=public.fd2_adaptive_step(a,(q->>'index')::integer,q->>'id',seq[i]);
  next_result:=public.fd2_adaptive_step(a,(q->>'index')::integer,q->>'id',seq[i]);
  if result<>next_result then raise exception 'Double response or grade';end if;
 end loop;
 if result->>'status'<>'finished' or (result->'summary'->>'earned')::integer<>9 or (result->'summary'->>'percent')::numeric<>36 then raise exception 'Wrong weighted grade';end if;
 result:=public.fd2_adaptive_step(btoken);
 if (result->'question'->>'index')::integer<>0 or result->>'seat'<>'2' then raise exception 'Participant state leakage';end if;
 for i in 1..5 loop q:=result->'question'; result:=public.fd2_adaptive_step(btoken,(q->>'index')::integer,q->>'id',0);end loop;
 if (result->'summary'->>'percent')::numeric<>100 then raise exception 'Full score failure';end if;
 perform set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
 s:=public.fd2_adaptive_results(sid);
 if s->'students'->0->'summary'->>'earned'<>'9' or s->'students'->1->'summary'->>'earned'<>'25' then raise exception 'Teacher result mismatch';end if;
 perform public.fd2_adaptive_close(sid);
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 begin perform public.fd2_adaptive_results(sid);raise exception 'Unexpected access' using errcode='ZX001';
 exception when sqlstate 'ZX001' then raise; when others then null;end;
 raise notice 'FD2 adaptive smoke passed';
end $$;
rollback;
