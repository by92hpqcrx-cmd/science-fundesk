-- Read only. Must return zero rows; no student answers displayed.
with old as (
 select d.user_id owner_id,d.class_code,e.ord,d.revision,e.item
 from public.fundesk_teacher_data d cross join lateral jsonb_array_elements(coalesce(d.payload->'writingTests','[]'::jsonb)) with ordinality e(item,ord)
), reconstructed as (
 select s.owner_id,s.class_code,s.legacy_ordinal ord,s.source_revision revision,
 p.metadata || jsonb_build_object('image',a.image_data,'answers',coalesce((select jsonb_object_agg(x.student_key,x.answer) from public.fd2_exam_submissions x where (x.owner_id,x.class_code,x.legacy_ordinal)=(s.owner_id,s.class_code,s.legacy_ordinal)),'{}'::jsonb)) item
 from public.fd2_exam_sessions s join public.fd2_exam_papers p using(owner_id,paper_id)
 join public.fd2_exam_assets a on a.owner_id=p.owner_id and a.fingerprint=p.fingerprint
)
select coalesce(o.owner_id,n.owner_id) owner_id,coalesce(o.class_code,n.class_code) class_code,coalesce(o.ord,n.ord) ordinal
from old o full join reconstructed n using(owner_id,class_code,ord)
where o.item is distinct from n.item or o.revision is distinct from n.revision;
