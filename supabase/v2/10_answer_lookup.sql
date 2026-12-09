begin;
create or replace function public.fd2_answer_lookup(p_token text,p_request uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare a public.fd2_answer_reservations%rowtype;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_request is null then raise exception 'Invalid credential'; end if;
 select ar.* into a from public.fd2_answer_reservations ar join public.fd2_live_participants p on p.session_id=ar.session_id and p.student_key=ar.student_key
 where p.token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') and ar.request_id=p_request;
 if not found then raise exception 'Reservation not found'; end if;
 return jsonb_build_object('request_id',a.request_id,'object_path',a.object_path,'byte_sha256',a.byte_sha256,'byte_count',a.byte_count,'encoding',a.encoding);
end $$;
revoke all on function public.fd2_answer_lookup(text,uuid) from public,anon,authenticated;
grant execute on function public.fd2_answer_lookup(text,uuid) to service_role;
commit;
