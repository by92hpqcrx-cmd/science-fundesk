-- Original project only. Read-only. Export result privately; contains student data.
begin transaction isolation level repeatable read read only;
select jsonb_build_object(
 'format','fundesk-owner-backup-v1',
 'exported_at',now(),
 'owner_id',u.id,
 'row_count',count(d.user_id),
 'rows',coalesce(jsonb_agg(jsonb_build_object(
   'class_code',d.class_code,'revision',d.revision,'payload',d.payload,
   'sha256',encode(sha256(convert_to(d.payload::text,'UTF8')),'hex')
 ) order by d.class_code) filter(where d.user_id is not null),'[]'::jsonb)
) as backup
from auth.users u left join public.fundesk_teacher_data d on d.user_id=u.id
where lower(u.email)='tracy197611@gmail.com'
group by u.id;
commit;
