-- Apply only to the isolated staging project after 06.
begin;
grant execute on function public.fd2_submission_status(text,uuid) to anon,authenticated;
commit;
