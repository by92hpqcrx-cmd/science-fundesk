begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
do $$declare r bigint;k text;n int;begin
r:=(public.fd2c_material_state()->>'revision')::bigint;n:=jsonb_array_length(public.fd2c_material_state()->'links');
k:=public.fd2c_material_save(null,'SYNTHETIC','https://example.test','',false,r)->>'id';
if jsonb_array_length(public.fd2c_material_state()->'links')<>n+1 then raise exception 'new link not visible';end if;
begin perform public.fd2c_material_save(k,'SYNTHETIC','https://example.test','',false,r);raise exception 'CAS failed';exception when serialization_failure then null;end;
perform public.fd2c_material_save(k,null,null,null,true,r+1);
if jsonb_array_length(public.fd2c_material_state()->'links')<>n then raise exception 'hide failed';end if;
end $$;
rollback;