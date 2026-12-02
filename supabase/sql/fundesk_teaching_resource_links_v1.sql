-- FunDesk 教師私人教學資源連結庫 v1
-- 與圖片 Storage 分離，不計入每人 20 MiB 圖片容量。
begin;
create table if not exists public.fundesk_teaching_resource_links (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 title text not null check(length(btrim(title)) between 1 and 180),
 url text not null check(length(url) between 1 and 2048),
 note text not null default '' check(length(note) <= 1000),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint fundesk_teaching_resource_links_http check(url ~* '^https?://')
);
create index if not exists fundesk_teaching_resource_links_owner_idx
 on public.fundesk_teaching_resource_links(owner_id,created_at desc);
alter table public.fundesk_teaching_resource_links enable row level security;
revoke all on public.fundesk_teaching_resource_links from anon,authenticated;
grant select,insert,update,delete on public.fundesk_teaching_resource_links to authenticated;
drop policy if exists "fundesk_resource_links_select_own" on public.fundesk_teaching_resource_links;
create policy "fundesk_resource_links_select_own" on public.fundesk_teaching_resource_links
 for select to authenticated using(owner_id=auth.uid() and public.fundesk_teaching_images_allowed());
drop policy if exists "fundesk_resource_links_insert_own" on public.fundesk_teaching_resource_links;
create policy "fundesk_resource_links_insert_own" on public.fundesk_teaching_resource_links
 for insert to authenticated with check(owner_id=auth.uid() and public.fundesk_teaching_images_allowed());
drop policy if exists "fundesk_resource_links_update_own" on public.fundesk_teaching_resource_links;
create policy "fundesk_resource_links_update_own" on public.fundesk_teaching_resource_links
 for update to authenticated using(owner_id=auth.uid() and public.fundesk_teaching_images_allowed())
 with check(owner_id=auth.uid() and public.fundesk_teaching_images_allowed());
drop policy if exists "fundesk_resource_links_delete_own" on public.fundesk_teaching_resource_links;
create policy "fundesk_resource_links_delete_own" on public.fundesk_teaching_resource_links
 for delete to authenticated using(owner_id=auth.uid() and public.fundesk_teaching_images_allowed());
commit;

-- 執行前提：已先執行 fundesk_teaching_images_private_v1.sql
-- 驗證：select id,title,url,created_at from public.fundesk_teaching_resource_links order by created_at desc;
