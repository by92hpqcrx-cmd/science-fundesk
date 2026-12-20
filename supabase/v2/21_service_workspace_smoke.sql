begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
do $$declare r bigint; n bigint; begin
select revision into r from public.fd2_service_get('contacts');
if r is null then raise exception 'missing data';end if;
n:=public.fd2_service_save('contacts',r,'[{"synthetic":true}]'::jsonb);
if n<>r+1 then raise exception 'bad revision';end if;
begin perform public.fd2_service_save('contacts',r,'[]');raise exception 'CAS accepted stale';exception when serialization_failure then null;end;
begin perform public.fd2_service_save('science_history',0,'[]');raise exception 'history write accepted';exception when raise_exception then if sqlerrm='history write accepted' then raise;end if;end;
begin perform count(*) from public.fd2_service_workspace;raise exception 'direct access accepted';exception when insufficient_privilege then null;end;
perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000111',true);
begin perform public.fd2_service_get('contacts');raise exception 'foreign access accepted';exception when insufficient_privilege then null;end;
begin perform public.fd2_service_save('materials',0,'[]');raise exception 'foreign write accepted';exception when insufficient_privilege then null;end;
end $$;
rollback;