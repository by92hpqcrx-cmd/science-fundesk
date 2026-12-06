-- FunDesk 學生端動態教室（需由 Supabase SQL Editor 執行一次）
-- 前置假設：public.fundesk_teacher_data 有 user_id, class_code, payload, revision 欄位。
-- 本檔不授予 anon 存取教師資料表的權限；只開放經班級分享 token 限制的 RPC。
begin;
create table if not exists public.fundesk_student_room_links(
 token_hash text primary key,
 owner_id uuid not null,
 class_code text not null,
 created_at timestamptz not null default now(),
 unique(owner_id,class_code)
);
alter table public.fundesk_student_room_links enable row level security;
revoke all on public.fundesk_student_room_links from anon, authenticated;

create or replace function public.fundesk_student_room_publish(p_token text, p_class_code text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
begin
 if auth.uid() is null then raise exception '請先登入教師帳號'; end if;
 if p_token !~ '^[0-9a-f]{64}$' or p_class_code !~ '^[A-Za-z0-9_-]{1,40}$'
 then raise exception '班級網址不正確'; end if;
 if not exists(select 1 from public.fundesk_teacher_data d where d.user_id=auth.uid() and d.class_code=p_class_code)
 then raise exception '沒有此班級的教師權限'; end if;
 insert into public.fundesk_student_room_links(token_hash,owner_id,class_code)
 values(md5(p_token),auth.uid(),p_class_code)
 on conflict(owner_id,class_code) do update set token_hash=excluded.token_hash;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fundesk_student_room_publish(text,text) from public;
grant execute on function public.fundesk_student_room_publish(text,text) to authenticated;

-- Helpers are internal. The shared link exposes only the active pet and its care status.
create or replace function public.fundesk_student_room_pet_id(p_payload jsonb,p_shared jsonb,p_code text)
returns text language sql immutable set search_path=public,pg_temp as $$
 select case
  when p_payload->>'classPetType' in ('dino','bear','panda','cat','rabbit','501','502','503','504','505','506','507')
    then p_payload->>'classPetType'
  when p_code in ('501','502','503','504','505','506','507') then p_code
  else '50'||(1+mod(coalesce((
    select n-1 from jsonb_array_elements_text(case when jsonb_typeof(p_shared->'classCodes')='array'
      then p_shared->'classCodes' else '[]'::jsonb end) with ordinality as codes(code,n)
    where code=p_code limit 1
  ),0),7))
 end
$$;
revoke all on function public.fundesk_student_room_pet_id(jsonb,jsonb,text) from public, anon, authenticated;

create or replace function public.fundesk_student_room_pet_state(p_saved jsonb,p_now bigint)
returns jsonb language plpgsql immutable set search_path=public,pg_temp as $$
declare
 v_warm int:=coalesce((p_saved->>'warmth')::int,0);
 v_updated bigint:=coalesce((p_saved->>'updated')::bigint,p_now);
 v_minutes bigint:=greatest(0,p_now-v_updated)/60000;
 v_steps bigint;
begin
 v_steps:=case when v_warm>=3 then least(5,v_minutes) else 0 end;
 return jsonb_build_object(
  'name',left(coalesce(p_saved->>'name',''),12),'warmth',v_warm,'xp',coalesce((p_saved->>'xp')::int,0),
  'updated',least(p_now,v_updated+60000*v_minutes),
  'stats',jsonb_build_object(
   'food',greatest(12,coalesce((p_saved->'stats'->>'food')::int,66)-3*v_steps),
   'joy',greatest(12,coalesce((p_saved->'stats'->>'joy')::int,66)-2*v_steps),
   'clean',greatest(12,coalesce((p_saved->'stats'->>'clean')::int,74)-2*v_steps),
   'energy',greatest(12,coalesce((p_saved->'stats'->>'energy')::int,72)-2*v_steps)));
end $$;
revoke all on function public.fundesk_student_room_pet_state(jsonb,bigint) from public, anon, authenticated;

create or replace function public.fundesk_student_room_read(p_token text)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_link public.fundesk_student_room_links%rowtype; v_payload jsonb;v_shared jsonb;v_students jsonb;v_points jsonb;v_pet text;
begin
 if p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('error','班級連結無效');end if;
 select * into v_link from public.fundesk_student_room_links where token_hash=md5(p_token);
 if not found then return jsonb_build_object('error','學生端尚未啟用，請老師在 FunDesk 聯絡簿按「啟用學生動態教室」');end if;
 select d.payload into v_payload from public.fundesk_teacher_data d where d.user_id=v_link.owner_id and d.class_code=v_link.class_code;
 if v_payload is null then return jsonb_build_object('error','找不到對應班級');end if;
 select d.payload into v_shared from public.fundesk_teacher_data d where d.user_id=v_link.owner_id and d.class_code='shared';
 select coalesce(jsonb_agg(jsonb_build_object('id',x->>'id','no',x->>'no','name',x->>'name','avatar',x->>'avatar')),'[]'::jsonb)
 into v_students from jsonb_array_elements(coalesce(v_payload->'students','[]'::jsonb)) x;
 select coalesce(jsonb_agg(jsonb_build_object('sid',x->>'sid','kind',x->>'kind',
 'rewardId',x->>'rewardId','cancelled',coalesce((x->>'cancelled')::boolean,false))),'[]'::jsonb) into v_points
 from jsonb_array_elements(coalesce(v_payload->'points','[]'::jsonb)) x
 where x->>'kind' in ('feeding-ticket-used','pet-care-ticket-used')
 or (x->>'kind'='redemption' and x->>'rewardId' in ('feeding-ticket','pet-care-ticket'));
 v_pet:=public.fundesk_student_room_pet_id(v_payload,v_shared,v_link.class_code);
 return jsonb_build_object('class_code',v_link.class_code,
 'class_name',coalesce(v_shared->'classMeta'->v_link.class_code->>'name',v_link.class_code),
 'students',v_students,'points',v_points,
 'attendance',coalesce((select jsonb_agg(jsonb_build_object('sid',x->>'sid','date',x->>'date','status',x->>'status')) from jsonb_array_elements(coalesce(v_payload->'attendance','[]'::jsonb)) x),'[]'::jsonb),
 'classPetType',coalesce(v_payload->'classPetType','null'::jsonb),
 'roomScene',coalesce(v_payload->'roomScene','"classroom"'::jsonb),
 'roomFeedingLog',coalesce(v_payload->'roomFeedingLog','[]'::jsonb),
 'roomFeeding',coalesce(v_payload->'roomFeeding','{}'::jsonb),
 'petCare',jsonb_build_object('id',v_pet,'state',public.fundesk_student_room_pet_state(
  v_payload->'classPetCare'->v_pet,(extract(epoch from clock_timestamp())*1000)::bigint)),
 'roomTeacherFeed',coalesce(v_payload->'roomTeacherFeed','{}'::jsonb));
end $$;
revoke all on function public.fundesk_student_room_read(text) from public;
grant execute on function public.fundesk_student_room_read(text) to anon, authenticated;

create or replace function public.fundesk_student_room_action(
 p_token text,p_action text,p_feeder text default null,p_target_type text default null,
 p_target_id text default null,p_food text default null,p_avatar text default null,
 p_passcode text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare v_link public.fundesk_student_room_links%rowtype;
 v_payload jsonb;v_shared jsonb;v_points jsonb;v_log jsonb;v_student jsonb;v_target jsonb;
 v_old jsonb;v_all jsonb;v_n int;v_bought int;v_used int;v_now bigint;
 v_until bigint;v_count int;v_name text;v_feedername text;
 v_id text;v_record jsonb;
begin
 if p_token !~ '^[0-9a-f]{64}$' then raise exception '班級連結無效';end if;
 select * into v_link from public.fundesk_student_room_links where token_hash=md5(p_token);
 if not found then raise exception '學生端尚未啟用';end if;
 select d.payload into v_payload from public.fundesk_teacher_data d
 where d.user_id=v_link.owner_id and d.class_code=v_link.class_code for update;
 if v_payload is null then raise exception '班級資料不存在';end if;
 select d.payload into v_shared from public.fundesk_teacher_data d where d.user_id=v_link.owner_id and d.class_code='shared';
 v_points:=coalesce(v_payload->'points','[]'::jsonb);v_log:=coalesce(v_payload->'roomFeedingLog','[]'::jsonb);
 v_now:=(extract(epoch from clock_timestamp())*1000)::bigint;
 if p_action='check_password' then
   if p_passcode is distinct from coalesce(v_shared->>'teacherFeedingPassword','13579') then raise exception '動態教室密碼錯誤';end if;
   return jsonb_build_object('ok',true);
 end if;
 if p_action='avatar' then
   if p_passcode is distinct from coalesce(v_shared->>'teacherFeedingPassword','13579') then raise exception '動態教室密碼錯誤';end if;
   if p_avatar is not null and (length(p_avatar)>60 or p_avatar !~ '^[A-Za-z0-9_-]+$') then raise exception '頭像名稱不正確';end if;
   select x into v_student from jsonb_array_elements(coalesce(v_payload->'students','[]'::jsonb)) x where x->>'id'=p_feeder limit 1;
   if v_student is null then raise exception '學生不存在';end if;
   select coalesce(jsonb_agg(case when x->>'id'=p_feeder then
     case when p_avatar is null then x-'avatar' else jsonb_set(x,'{avatar}',to_jsonb(p_avatar)) end
     else x end),'[]'::jsonb) into v_all from jsonb_array_elements(v_payload->'students') x;
   v_payload:=jsonb_set(v_payload,'{students}',v_all,true);
 elsif p_action='feed' then
   if p_food is null or p_food not in ('apple','banana','strawberry','grapes','cookie','donut','juice','milk','bamboo','fish','bone','pinecone','carrot')
   then raise exception '食物選項無效';end if;
   if p_target_type is null or p_target_type not in ('student','teacher')
     then raise exception '請在班寵小屋照顧班寵'; end if;
   select x into v_student from jsonb_array_elements(coalesce(v_payload->'students','[]'::jsonb)) x where x->>'id'=p_feeder limit 1;
   if v_student is null then raise exception '請以學生餵食券餵食';end if;
   v_feedername:=v_student->>'name';
   select count(*) into v_bought from jsonb_array_elements(v_points) x where x->>'sid'=p_feeder and x->>'kind'='redemption' and x->>'rewardId'='feeding-ticket' and coalesce((x->>'cancelled')::boolean,false)=false;
   select count(*) into v_used from jsonb_array_elements(v_points) x where x->>'sid'=p_feeder and x->>'kind'='feeding-ticket-used' and coalesce((x->>'cancelled')::boolean,false)=false;
   select v_used+count(*) into v_used from jsonb_array_elements(v_log) x where x->>'feederSid'=p_feeder and x->>'ticketUsed'='true' and not(x?'ledgerId');
   if v_bought<=v_used then raise exception '餵食券不足';end if;
   if p_target_type='student' then
     select x into v_target from jsonb_array_elements(coalesce(v_payload->'students','[]'::jsonb)) x where x->>'id'=p_target_id limit 1;
     if v_target is null then raise exception '找不到餵食對象';end if;
     v_name:=v_target->>'name';
     v_old:=coalesce(v_payload->'roomFeeding'->p_target_id,'{}'::jsonb);
     v_n:=3;
   else
     v_name:='老師';v_old:=coalesce(v_payload->'roomTeacherFeed','{}'::jsonb);v_n:=3;
   end if;
   v_until:=coalesce((v_old->>'until')::bigint,0);
   if v_until>v_now then raise exception '目前吃飽休息中';end if;
   v_count:=case when v_until>0 then 0 else coalesce((v_old->>'count')::int,0) end;
   if v_count>=v_n then raise exception '目前已吃飽';end if;
   v_count:=v_count+1;
   v_record:=jsonb_build_object('count',v_count,'until',case when v_count>=v_n then v_now+3600000 else 0 end);
   if p_target_type='student' then
     v_payload:=jsonb_set(v_payload,'{roomFeeding}',coalesce(v_payload->'roomFeeding','{}'::jsonb),true);
     v_payload:=jsonb_set(v_payload,array['roomFeeding',p_target_id],v_record,true);
   else
     v_payload:=jsonb_set(v_payload,'{roomTeacherFeed}',v_record,true);
   end if;
   v_id:=gen_random_uuid()::text;
   v_points:=v_points||jsonb_build_array(jsonb_build_object('id',v_id,'sid',p_feeder,'date',(now() at time zone 'Asia/Taipei')::date,
     'delta',0,'kind','feeding-ticket-used','reason','餵食券使用','target',v_name));
   v_payload:=jsonb_set(v_payload,'{points}',v_points,true);
   v_log:=v_log||jsonb_build_array(jsonb_build_object('kind',p_target_type,'name',v_name,'sid',case when p_target_type='student' then p_target_id else null end,
     'food',p_food,'count',v_count,
     'at',v_now,'feederSid',p_feeder,'feederName',v_feedername,'ticketUsed',true,'ledgerId',v_id));
   if jsonb_array_length(v_log)>150 then
     select coalesce(jsonb_agg(x order by n),'[]'::jsonb) into v_log from
       (select x,n from jsonb_array_elements(v_log) with ordinality t(x,n) order by n desc limit 150) recent;
   end if;
   v_payload:=jsonb_set(v_payload,'{roomFeedingLog}',v_log,true);
 else
   raise exception '不支援此操作';
 end if;
 update public.fundesk_teacher_data set payload=v_payload,revision=coalesce(revision,0)+1
 where user_id=v_link.owner_id and class_code=v_link.class_code;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.fundesk_student_room_action(text,text,text,text,text,text,text,text) from public;
grant execute on function public.fundesk_student_room_action(text,text,text,text,text,text,text,text) to anon, authenticated;

create or replace function public.fundesk_student_room_pet_care(
 p_token text,p_pet text,p_action text,p_student text default null,p_care_type text default null,
 p_item text default null,p_name text default null,p_passcode text default null)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
 v_link public.fundesk_student_room_links%rowtype; v_payload jsonb; v_shared jsonb;
 v_pet text; v_state jsonb; v_points jsonb; v_teacher boolean; v_balance int;
 v_now bigint; v_stat int; v_gain int;
begin
 if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception '班級連結無效'; end if;
 select * into v_link from public.fundesk_student_room_links where token_hash=md5(p_token);
 if not found then raise exception '學生端尚未啟用'; end if;
 select payload into v_payload from public.fundesk_teacher_data
  where user_id=v_link.owner_id and class_code=v_link.class_code for update;
 if v_payload is null then raise exception '班級資料不存在'; end if;
 select payload into v_shared from public.fundesk_teacher_data
  where user_id=v_link.owner_id and class_code='shared';
 v_pet:=public.fundesk_student_room_pet_id(v_payload,v_shared,v_link.class_code);
 if p_pet is distinct from v_pet then raise exception '班寵已切換，請重新選擇'; end if;

 v_teacher:=p_passcode is not null;
 v_points:=coalesce(v_payload->'points','[]'::jsonb);
 if v_teacher then
  if p_passcode is distinct from coalesce(v_shared->>'teacherFeedingPassword','13579')
    then raise exception '動態教室密碼錯誤'; end if;
 else
  if not exists(select 1 from jsonb_array_elements(coalesce(v_payload->'students','[]'::jsonb)) e where e->>'id'=p_student)
    then raise exception '請先啟用班寵照護券'; end if;
  select count(*) filter(where e->>'kind'='redemption' and e->>'rewardId'='pet-care-ticket') -
    count(*) filter(where e->>'kind'='pet-care-ticket-used') into v_balance
   from jsonb_array_elements(v_points) e where e->>'sid'=p_student and coalesce((e->>'cancelled')::boolean,false)=false;
  if v_balance<1 then raise exception '班寵照護券不足'; end if;
 end if;

 v_now:=(extract(epoch from clock_timestamp())*1000)::bigint;
 v_state:=public.fundesk_student_room_pet_state(v_payload->'classPetCare'->v_pet,v_now);
 if v_state->>'name'='' then
  v_state:=jsonb_set(v_state,'{name}',to_jsonb(case v_pet
   when 'dino' then '小恐龍' when 'bear' then '小熊' when 'panda' then '小貓' when 'cat' then '小兔' when 'rabbit' then '熊貓'
   when '501' then '企鵝' when '502' then '兔兔' when '503' then '松鼠' when '504' then '小鳥'
   when '505' then '貓貓' when '506' then '小狗' when '507' then '大象' else '班寵' end));
 end if;
 if p_action='warm' and (v_state->>'warmth')::int<3 then
  v_state:=v_state||jsonb_build_object('warmth',(v_state->>'warmth')::int+1,'updated',v_now);
 elsif p_action='rename' and v_teacher and p_name is not null and char_length(btrim(p_name)) between 1 and 12 then
  if v_state->>'name'=btrim(p_name) then return jsonb_build_object('ok',true,'improved',false); end if;
  v_state:=jsonb_set(v_state,'{name}',to_jsonb(btrim(p_name)));
 elsif p_action='care' and (v_state->>'warmth')::int>=3 then
  v_gain:=case p_care_type when 'food' then 28 when 'joy' then 29 when 'clean' then 30 when 'energy' then 29 end;
  if v_gain is null or p_item is null or not (
    (p_care_type='food' and p_item in ('apple','banana','strawberry','grapes','cookie','donut','juice','milk','bamboo','fish','bone','pinecone','carrot'))
    or (p_care_type='joy' and p_item in ('ball','kite'))
    or (p_care_type='clean' and p_item in ('sponge','shower'))
    or (p_care_type='energy' and p_item='bed')
  ) then raise exception '此照護用品無法使用'; end if;
  v_stat:=(v_state->'stats'->>p_care_type)::int;
  if v_stat>=100 then return jsonb_build_object('ok',true,'improved',false); end if;
  v_state:=jsonb_set(v_state,array['stats',p_care_type],to_jsonb(least(100,v_stat+v_gain)));
  v_state:=jsonb_set(v_state,'{xp}',to_jsonb(least(14,(v_state->>'xp')::int+1)));
 else
  raise exception '班寵狀態已更新，請重新選擇';
 end if;

 if not v_teacher then
  v_points:=v_points||jsonb_build_array(jsonb_build_object(
   'id',gen_random_uuid()::text,'sid',p_student,'date',(now() at time zone 'Asia/Taipei')::date,
   'delta',0,'kind','pet-care-ticket-used','petId',v_pet,'reason','使用班寵照護券'));
  v_payload:=jsonb_set(v_payload,'{points}',v_points,true);
 end if;
 v_payload:=jsonb_set(v_payload,'{classPetCare}',coalesce(v_payload->'classPetCare','{}'::jsonb),true);
 v_payload:=jsonb_set(v_payload,array['classPetCare',v_pet],v_state,true);
 update public.fundesk_teacher_data set payload=v_payload,revision=coalesce(revision,0)+1
  where user_id=v_link.owner_id and class_code=v_link.class_code;
 return jsonb_build_object('ok',true,'improved',true);
end $$;
revoke all on function public.fundesk_student_room_pet_care(text,text,text,text,text,text,text,text) from public;
grant execute on function public.fundesk_student_room_pet_care(text,text,text,text,text,text,text,text) to anon, authenticated;

commit;
