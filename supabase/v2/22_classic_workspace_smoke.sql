begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
do $$ declare r bigint; v jsonb; begin
 if (select count(*) from public.fd2_classic_rows())<2 then raise exception 'missing workspace';end if;
 r:=public.fd2_classic_save('fd2-classic-smoke-20261220','{"students":[],"unknownHistorical":{"retain":true}}',0);
 if r<>1 then raise exception 'insert failed';end if;
 r:=public.fd2_classic_save('fd2-classic-smoke-20261220','{"students":[],"points":[]}',1);
 select payload into v from public.fd2_classic_rows('fd2-classic-smoke-20261220');
 if r<>2 or v->'unknownHistorical' is distinct from '{"retain":true}'::jsonb then raise exception 'history lost';end if;
 begin perform public.fd2_classic_save('fd2-classic-smoke-20261220','{"students":[],"points":[1]}',1);raise exception 'stale accepted';exception when serialization_failure then null;end;
 perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000111',true);
 begin perform public.fd2_classic_rows();raise exception 'foreign read accepted';exception when insufficient_privilege then null;end;
 begin perform public.fd2_classic_save('fd2-classic-smoke-20261220','{"students":[]}',2);raise exception 'foreign write accepted';exception when insufficient_privilege then null;end;
 end $$;
rollback;