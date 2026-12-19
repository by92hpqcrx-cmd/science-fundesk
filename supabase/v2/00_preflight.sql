-- Read only. Run on staging snapshot.
select count(*) as source_rows from public.fundesk_teacher_data;
select count(*) as malformed_arrays from public.fundesk_teacher_data
where payload ? 'writingTests' and jsonb_typeof(payload->'writingTests') is distinct from 'array';
select count(*) as malformed_exams from public.fundesk_teacher_data d
cross join lateral jsonb_array_elements(case when jsonb_typeof(d.payload->'writingTests')='array' then d.payload->'writingTests' else '[]'::jsonb end) e
where jsonb_typeof(e) is distinct from 'object' or jsonb_typeof(e->'image') is distinct from 'string' or jsonb_typeof(e->'answers') is distinct from 'object';
-- Both malformed counts must be zero.
