-- Staging only; run after 15 and actual import.
begin read only;
select owner_id,source_owner_id,count(*) as imported_rows,
 count(*) filter(where sha256=encode(sha256(convert_to(payload::text,'UTF8')),'hex')) as verified_rows,
 count(*) filter(where class_code='shared') as shared_rows,
 sum(octet_length(payload::text)) as payload_bytes
from public.fd2_owner_import_archive
where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'
group by owner_id,source_owner_id;
select class_code,revision,sha256,
 case when jsonb_typeof(payload->'writingTests')='array' then jsonb_array_length(payload->'writingTests') else 0 end as writing_tests,
 case when jsonb_typeof(payload->'students')='array' then jsonb_array_length(payload->'students') else null end as student_count
from public.fd2_owner_import_archive
where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'
order by class_code;
commit;
