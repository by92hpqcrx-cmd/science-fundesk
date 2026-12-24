-- V2 linked adaptive quiz smoke test. Synthetic classes only; every change is rolled back.
begin;
do $$
declare owner uuid:='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'; ca text:='qa_adaptive_class_a';cb text:='qa_adaptive_class_b'; b jsonb; a jsonb; other jsonb; result jsonb; q jsonb; sid uuid; tok text; legacy jsonb; failed boolean;
begin
 perform set_config('request.jwt.claim.sub',owner::text,true);
 if has_function_privilege('anon','public.fd2_adaptive_roster()','execute') or has_function_privilege('anon','public.fd2_adaptive_create_class(text,integer,integer,integer[],jsonb,text,text[],integer)','execute') or has_function_privilege('anon','public.fd2_adaptive_class_list()','execute') or has_function_privilege('anon','public.fd2_adaptive_class_results(uuid)','execute') then raise exception 'Anonymous teacher access';end if;
 insert into public.fd2_workspace_rows(owner_id,class_code,revision,payload)
 values (owner,ca,1,'{"students":[{"id":"qa-adaptive-a1","no":1,"name":"Synthetic A"}]}'::jsonb),
 (owner,cb,1,'{"students":[{"id":"qa-adaptive-b1","no":1,"name":"Synthetic B"}]}'::jsonb);
 if not exists(select 1 from jsonb_array_elements(public.fd2_adaptive_roster()) x where x->>'code'=ca and x->'students'->0->>'id'='qa-adaptive-a1') then raise exception 'Roster missing';end if;
 select jsonb_agg(jsonb_build_object('id','qa-'||n,'text','Synthetic Q'||n,'options',jsonb_build_array('yes','no'),'answer',0,'level',n)) into b from generate_series(1,3) n;
 failed:=false;begin perform public.fd2_adaptive_create_class('Wrong class',1,3,array[1,3,5],b,ca,array['qa-adaptive-b1'],5);exception when others then failed:=true;end;
 if not failed then raise exception 'Accepted cross-class student';end if;
 a:=public.fd2_adaptive_create_class('Synthetic A',1,3,array[1,3,5],b,ca,array['qa-adaptive-a1'],5);
 other:=public.fd2_adaptive_create_class('Synthetic B',1,3,array[1,3,5],b,cb,array['qa-adaptive-b1'],5);
 sid:=(a->>'id')::uuid;tok:=a->'invites'->0->>'token';
 if a->'invites'->0->>'studentId'<>'qa-adaptive-a1' or other->'invites'->0->>'studentId'<>'qa-adaptive-b1' or tok=other->'invites'->0->>'token' then raise exception 'Wrong identity or token';end if;
 perform set_config('request.jwt.claim.sub','',true);perform set_config('request.jwt.claims','{}',true);
 result:=public.fd2_adaptive_step(tok);q:=result->'question';
 if result ? 'studentName' or result ? 'studentId' or result ? 'classCode' or q ? 'answer' then raise exception 'Student data leak';end if;
 result:=public.fd2_adaptive_step(tok,0,q->>'id',0);
 if result->>'status'<>'finished' or (result->'summary'->>'percent')::numeric is distinct from 100::numeric then raise exception 'Grade mismatch';end if;
 perform set_config('request.jwt.claim.sub',owner::text,true);
 result:=public.fd2_adaptive_class_results(sid);
 if result->>'classCode'<>ca or result->'students'->0->>'studentId'<>'qa-adaptive-a1' or (result->'students'->0->'summary'->>'percent')::numeric<>100 then raise exception 'Class result mismatch';end if;
 result:=public.fd2_adaptive_class_results((other->>'id')::uuid);
 if result->>'classCode'<>cb or result->'students'->0->>'studentId'<>'qa-adaptive-b1' or (result->'students'->0->>'finished')::boolean then raise exception 'Cross-class result contamination';end if;
 if not exists(select 1 from jsonb_array_elements(public.fd2_adaptive_class_list()) x where x->>'id'=sid::text and x->>'classCode'=ca) then raise exception 'Missing class record';end if;
 legacy:=public.fd2_adaptive_create('Synthetic legacy',1,3,array[1,3,5],b,array['1'],5);
 result:=public.fd2_adaptive_class_results((legacy->>'id')::uuid);
 if result->>'classCode' is not null or result->'students'->0->>'studentId' is not null then raise exception 'Legacy record incorrectly mapped';end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
 failed:=false;begin perform public.fd2_adaptive_class_results(sid);exception when others then failed:=true;end;if not failed then raise exception 'Unauthorized result read';end if;
 failed:=false;begin perform public.fd2_adaptive_roster();exception when others then failed:=true;end;if not failed then raise exception 'Unauthorized roster read';end if;
end $$;
select 'FD2 class adaptive smoke passed' as result;
rollback;
