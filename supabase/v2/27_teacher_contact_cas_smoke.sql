begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','9dfc8d15-8e96-439a-b1fc-9dc252fd07bb',true);
do $$declare c text;r bigint;begin
select class_code into c from public.fd2_classic_rows() where class_code<>'shared' limit 1;
r:=(public.fd2c_contact_teacher_get(c)->>'revision')::bigint;
perform public.fd2c_contact_teacher_save(c,'2099-01-01','synthetic','','',r);
if (public.fd2c_contact_teacher_get(c)->>'revision')::bigint<>r+1 then raise exception 'bad revision';end if;
begin perform public.fd2c_contact_teacher_save(c,'2099-01-01','outdated','','',r);raise exception 'stale write accepted';exception when serialization_failure then null;end;
end $$;
rollback;