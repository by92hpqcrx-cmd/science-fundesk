begin;
create function fd2_workspace_private.fd2c_material_list()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t uuid:=auth.uid(); out_rows jsonb;
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501';end if;
 with entries as (
 select val,ordinality,priority from public.fd2_service_workspace s cross join lateral (
 select val,ordinality,1 priority from jsonb_array_elements(coalesce(s.source_payload->'legacy'->'links','[]')) with ordinality t(val,ordinality)
 union all select val,ordinality,2 from jsonb_array_elements(coalesce(s.source_payload->'previous_v2'->'links','[]')) with ordinality t(val,ordinality)
 union all select val,ordinality,3 from jsonb_array_elements(s.edits) with ordinality t(val,ordinality)) x where s.owner_id=t and kind='materials'
 ), latest as (select distinct on(val->>'id') val from entries where val->>'id' is not null order by val->>'id',priority desc,ordinality desc)
 select coalesce(jsonb_agg(val order by coalesce(val->>'updated_at','') desc),'[]') into out_rows from latest where val->>'hidden' is distinct from 'true';
 return out_rows;
end $$;
create function fd2_workspace_private.fd2c_material_save(p_id text,p_title text,p_url text,p_note text,p_hide boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t uuid:=auth.uid(); old_edits jsonb; item jsonb; key text:=coalesce(p_id,gen_random_uuid()::text);
begin
 if t is distinct from '9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'::uuid then raise exception 'Not authorized' using errcode='42501';end if;
 if key !~ '^[A-Za-z0-9_-]{1,100}$' or p_hide is null then raise exception 'Invalid id';end if;
 if not p_hide and (length(trim(coalesce(p_title,''))) not between 1 and 150 or length(coalesce(p_url,'')) not between 1 and 2000 or p_url !~* '^https?://[^[:space:]@]+([/?#][^[:space:]]*)?$' or length(coalesce(p_note,''))>1000) then raise exception 'Invalid resource';end if;
 select edits into strict old_edits from public.fd2_service_workspace where owner_id=t and kind='materials' for update;
 if p_id is not null and not exists(select 1 from jsonb_array_elements(fd2_workspace_private.fd2c_material_list()) x where x->>'id'=key) then raise exception 'Resource no longer exists';end if;
 item:=case when p_hide then jsonb_build_object('id',key,'hidden',true) else jsonb_build_object('id',key,'title',trim(p_title),'url',p_url,'note',coalesce(p_note,''),'updated_at',clock_timestamp()) end;
 update public.fd2_service_workspace set edits=(select coalesce(jsonb_agg(x),'[]') from jsonb_array_elements(old_edits) x where x->>'id' is distinct from key)||jsonb_build_array(item),revision=revision+1 where owner_id=t and kind='materials';
 return jsonb_build_object('ok',true,'id',key);
end $$;
create function public.fd2c_material_list() returns jsonb language sql stable security invoker set search_path='' as $$select fd2_workspace_private.fd2c_material_list()$$;
create function public.fd2c_material_save(p_id text,p_title text,p_url text,p_note text,p_hide boolean default false) returns jsonb language sql security invoker set search_path='' as $$select fd2_workspace_private.fd2c_material_save(p_id,p_title,p_url,p_note,p_hide)$$;
revoke all on function public.fd2c_material_list(),public.fd2c_material_save(text,text,text,text,boolean),fd2_workspace_private.fd2c_material_list(),fd2_workspace_private.fd2c_material_save(text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function public.fd2c_material_list(),public.fd2c_material_save(text,text,text,text,boolean),fd2_workspace_private.fd2c_material_list(),fd2_workspace_private.fd2c_material_save(text,text,text,text,boolean) to authenticated;
create or replace function public.fd2_classic_features() returns jsonb language sql stable security invoker set search_path='' as $$select case when auth.uid()='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' then jsonb_build_object('role','teacher','features',jsonb_build_object('student_delete',true,'contact',true,'personal',false,'sky',false,'monopoly',false,'teachingImages',true)) else jsonb_build_object('role','disabled','features','{}'::jsonb) end$$;
commit;