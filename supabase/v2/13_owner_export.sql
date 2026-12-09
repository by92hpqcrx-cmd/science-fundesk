-- Run only in the original project SQL editor. Read-only inventory.
-- Replace the email if the production teacher account differs.
begin read only;
select u.id as owner_id, count(d.user_id) as class_rows,
 coalesce(sum(octet_length(d.payload::text)),0) as payload_bytes
from auth.users u left join public.fundesk_teacher_data d on d.user_id=u.id
where lower(u.email)='tracy197611@gmail.com'
group by u.id;
select d.class_code, d.revision,
 octet_length(d.payload::text) as payload_bytes,
 (select jsonb_object_agg(k,octet_length(v::text)) from jsonb_each(d.payload) as e(k,v)) as field_bytes
from public.fundesk_teacher_data d join auth.users u on u.id=d.user_id
where lower(u.email)='tracy197611@gmail.com'
order by d.class_code;
commit;
