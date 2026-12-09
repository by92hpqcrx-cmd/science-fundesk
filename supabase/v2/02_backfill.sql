-- STAGING ONLY. Frozen source snapshot. Atomic, rerunnable for unchanged source.
begin;
do $$ declare r record; p bigint; h text; begin
 if exists(select 1 from public.fundesk_teacher_data where payload ? 'writingTests' and jsonb_typeof(payload->'writingTests') is distinct from 'array') then raise exception 'Invalid writingTests'; end if;
 for r in select d.user_id,d.class_code,d.revision,e.item,e.ord
 from public.fundesk_teacher_data d cross join lateral jsonb_array_elements(coalesce(d.payload->'writingTests','[]'::jsonb)) with ordinality e(item,ord)
 loop
 if jsonb_typeof(r.item) is distinct from 'object' or jsonb_typeof(r.item->'image') is distinct from 'string' or jsonb_typeof(r.item->'answers') is distinct from 'object' then raise exception 'Unexpected exam format'; end if;
 if exists(select 1 from public.fd2_exam_sessions s where s.owner_id=r.user_id and s.class_code=r.class_code and s.legacy_ordinal=r.ord) then continue; end if;
 h:=encode(sha256(convert_to(r.item->>'image','UTF8')),'hex');
 insert into public.fd2_exam_assets values(r.user_id,h,r.item->>'image') on conflict do nothing;
 if not exists(select 1 from public.fd2_exam_assets where owner_id=r.user_id and fingerprint=h and image_data=r.item->>'image') then raise exception 'Hash collision'; end if;
 insert into public.fd2_exam_papers(owner_id,fingerprint,metadata) values(r.user_id,h,r.item-'image'-'answers') returning paper_id into p;
 insert into public.fd2_exam_sessions values(r.user_id,r.class_code,r.ord,r.revision,p);
 insert into public.fd2_exam_submissions select r.user_id,r.class_code,r.ord,a.key,a.value from jsonb_each(r.item->'answers') a;
 end loop;
end $$;
commit;
