-- STAGING ONLY. Private bucket; no browser policies or public URLs.
begin;
insert into storage.buckets(id,name,public) values('fundesk-exam-assets','fundesk-exam-assets',false) on conflict(id) do nothing;
do $$ begin
 if not exists(select 1 from storage.buckets where id='fundesk-exam-assets' and not public) then raise exception 'Bucket must be private'; end if;
end $$;
create table public.fd2_asset_uploads (
 owner_id uuid not null, fingerprint text not null, object_path text not null unique,
 byte_sha256 text not null check(byte_sha256 ~ '^[0-9a-f]{64}$'),
 verified_at timestamptz not null default now(),
 primary key(owner_id,fingerprint),
 foreign key(owner_id,fingerprint) references public.fd2_exam_assets(owner_id,fingerprint),
 check(object_path=owner_id::text||'/'||fingerprint)
);
alter table public.fd2_asset_uploads enable row level security;
revoke all on public.fd2_asset_uploads from public,anon,authenticated;
commit;
