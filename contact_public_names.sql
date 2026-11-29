-- Run once in the Supabase database used by FunDesk.
-- Only returns the two display names for an existing valid notebook token.
begin;
create or replace function public.fundesk_contact_public_names(p_token text)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('subject',n.display_name,'homeroom',s.homeroom_name)
 from public.fundesk_contact_shares s
 left join public.fundesk_contact_teacher_names n on n.teacher_id=s.teacher_id
 where p_token ~ '^[0-9a-f]{64}$' and s.share_token=p_token
 limit 1;
$$;
revoke all on function public.fundesk_contact_public_names(text) from public,anon,authenticated;
grant execute on function public.fundesk_contact_public_names(text) to anon,authenticated;
notify pgrst,'reload schema';
commit;
