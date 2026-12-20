begin;
create table fd2_workspace_private.fd2_classic_reconciliation_backup (
 owner_id uuid not null, source text not null check(source in ('workspace','compatibility')), class_code text not null, revision bigint not null, payload jsonb not null, sha256 text not null check(sha256=encode(pg_catalog.sha256(convert_to(payload::text,'UTF8')),'hex')), backed_up_at timestamptz not null default now(), primary key(owner_id,source,class_code)
);
alter table fd2_workspace_private.fd2_classic_reconciliation_backup enable row level security;
revoke all on fd2_workspace_private.fd2_classic_reconciliation_backup from public,anon,authenticated,service_role;
lock table public.fd2_workspace_rows,public.fundesk_teacher_data in share mode;
insert into fd2_workspace_private.fd2_classic_reconciliation_backup(owner_id,source,class_code,revision,payload,sha256)
select owner_id,'workspace',class_code,revision,payload,encode(pg_catalog.sha256(convert_to(payload::text,'UTF8')),'hex') from public.fd2_workspace_rows where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb'
union all
select user_id,'compatibility',class_code,revision,payload,encode(pg_catalog.sha256(convert_to(payload::text,'UTF8')),'hex') from public.fundesk_teacher_data where user_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb';
do $$ begin
 if not exists(select 1 from fd2_workspace_private.fd2_classic_reconciliation_backup where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and source='workspace' and class_code='shared') or not exists(select 1 from fd2_workspace_private.fd2_classic_reconciliation_backup where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and source='compatibility' and class_code='shared') then raise exception 'Missing source';end if;
 if (select count(*) from public.fd2_workspace_rows where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb')<>(select count(*) from fd2_workspace_private.fd2_classic_reconciliation_backup where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and source='workspace') or (select count(*) from public.fundesk_teacher_data where user_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb')<>(select count(*) from fd2_workspace_private.fd2_classic_reconciliation_backup where owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and source='compatibility') then raise exception 'Backup count mismatch';end if;
 if exists(select 1 from public.fd2_workspace_rows w join fd2_workspace_private.fd2_classic_reconciliation_backup b on b.owner_id=w.owner_id and b.class_code=w.class_code and b.source='workspace' where w.owner_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and (w.payload is distinct from b.payload or w.revision is distinct from b.revision)) or exists(select 1 from public.fundesk_teacher_data w join fd2_workspace_private.fd2_classic_reconciliation_backup b on b.owner_id=w.user_id and b.class_code=w.class_code and b.source='compatibility' where w.user_id='9dfc8d15-8e96-439a-b1fc-9dc252fd07bb' and (w.payload is distinct from b.payload or w.revision is distinct from b.revision)) then raise exception 'Backup verification failed';end if;
end $$;
commit;