-- STAGING ONLY. No V1 modifications. Admin-only shadow tables.
begin;
create table public.fd2_exam_assets (
 owner_id uuid not null, fingerprint text not null, image_data text not null,
 primary key(owner_id,fingerprint),
 check(fingerprint=encode(sha256(convert_to(image_data,'UTF8')),'hex'))
);
create table public.fd2_exam_papers (
 owner_id uuid not null, paper_id bigint generated always as identity,
 fingerprint text not null, metadata jsonb not null,
 primary key(owner_id,paper_id),
 foreign key(owner_id,fingerprint) references public.fd2_exam_assets(owner_id,fingerprint)
);
create table public.fd2_exam_sessions (
 owner_id uuid not null, class_code text not null, legacy_ordinal bigint not null,
 source_revision bigint not null, paper_id bigint not null,
 primary key(owner_id,class_code,legacy_ordinal),
 foreign key(owner_id,paper_id) references public.fd2_exam_papers(owner_id,paper_id)
);
create table public.fd2_exam_submissions (
 owner_id uuid not null, class_code text not null, legacy_ordinal bigint not null,
 student_key text not null, answer jsonb not null,
 primary key(owner_id,class_code,legacy_ordinal,student_key),
 foreign key(owner_id,class_code,legacy_ordinal) references public.fd2_exam_sessions(owner_id,class_code,legacy_ordinal)
);
do $$ declare t text; begin
 foreach t in array array['fd2_exam_assets','fd2_exam_papers','fd2_exam_sessions','fd2_exam_submissions'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 end loop;
end $$;
commit;
