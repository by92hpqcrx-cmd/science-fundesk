begin;
insert into storage.buckets(id,name,public,file_size_limit) values('fd2-private-answers','fd2-private-answers',false,2097152) on conflict(id) do nothing;
do $$ begin
if not exists(select 1 from storage.buckets where id='fd2-private-answers' and not public and file_size_limit=2097152) then raise exception 'Unsafe bucket'; end if;
end $$;
create table public.fd2_answer_reservations(
 session_id uuid not null, student_key text not null, request_id uuid not null unique,
 object_path uuid not null unique default gen_random_uuid(),
 byte_sha256 text not null check(byte_sha256 ~ '^[0-9a-f]{64}$'),
 byte_count integer not null check(byte_count between 1 and 2097152),
 encoding text not null check(encoding in ('identity','gzip')),
 created_at timestamptz not null default clock_timestamp(),
 primary key(session_id,student_key),
 foreign key(session_id,student_key) references public.fd2_live_participants(session_id,student_key)
);
alter table public.fd2_answer_reservations enable row level security;
revoke all on public.fd2_answer_reservations from public,anon,authenticated;
commit;
