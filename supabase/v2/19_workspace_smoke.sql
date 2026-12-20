-- STAGING ONLY, after 19_workspace.sql, BEFORE real activation.
-- All synthetic changes roll back; abort if working rows already exist.
begin;
do $$ begin
 if exists(select 1 from public.fd2_workspace_rows) then raise exception 'Smoke requires empty workspace; use independent test project instead'; end if;
end $$;
insert into public.fd2_workspace_rows(owner_id,class_code,revision,payload)
values ('9dfc8d15-8e96-439a-b1fc-9dc252fd07bb','shared',1,'{"classCodes":["__fd2_test__"],"classMeta":{},"preserved":{"value":1}}'),
('9dfc8d15-8e96-439a-b1fc-9dc252fd07bb','__fd2_test__',2,'{"students":[{"id":"synthetic","name":"TEST","no":1}],"points":[],"historic":{"keep":true}}');
set local role authenticated;
select set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
do $$ declare n bigint; p jsonb; begin
 if (select count(*) from public.fd2_workspace_index())<>2 then raise exception 'Index mismatch'; end if;
 n:=public.fd2_workspace_patch('__fd2_test__',2,'{"points":[{"sid":"synthetic","delta":2}]}'::jsonb);
 if n<>3 then raise exception 'Wrong revision'; end if;
 select payload into p from public.fd2_workspace_get('__fd2_test__');
 if p->'historic' is distinct from '{"keep":true}'::jsonb then raise exception 'Preservation mismatch'; end if;
 begin
  perform public.fd2_workspace_patch('__fd2_test__',2,'{"points":[]}'::jsonb);
  raise exception 'Expected conflict was not raised';
 exception when serialization_failure then null; end;
 begin
  perform public.fd2_workspace_patch('__fd2_test__',3,'{"historic":{}}'::jsonb);
  raise exception 'Protected field wrote';
 exception when others then if SQLERRM not like 'Field not writable:%' then raise; end if; end;
 begin
  perform count(*) from public.fd2_workspace_rows;
  raise exception 'Direct table access unexpectedly succeeded';
 exception when insufficient_privilege then null; end;
 n:=public.fd2_workspace_create_class('__fd2_new__','測試班',1);
 if n<>2 or (select count(*) from public.fd2_workspace_index())<>3 then raise exception 'Atomic class creation failed'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
do $$ begin
 begin perform count(*) from public.fd2_workspace_index();raise exception 'Other user access succeeded';
 exception when insufficient_privilege then null; end;
 begin perform count(*) from public.fd2_workspace_get('__fd2_test__');raise exception 'Other user data access succeeded';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
