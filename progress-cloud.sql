-- Run once in the Supabase SQL Editor as the project owner.
-- No real names, chat data or phone numbers are stored. Codes are bearer secrets.
begin;
create schema if not exists li_private;
revoke all on schema li_private from public,anon,authenticated;
create table if not exists li_private.progress (
 login_hash bytea primary key,
 tasks jsonb not null default '{}'::jsonb check(jsonb_typeof(tasks)='object' and octet_length(tasks::text)<=32768),
 revision bigint not null default 0 check(revision>=0),
 updated_at timestamptz not null default now()
);
alter table li_private.progress enable row level security;
revoke all on li_private.progress from public,anon,authenticated;

create or replace function public.li_progress_create(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_code is null or p_code !~ '^[0-9]{40}$' then raise exception 'Invalid code' using errcode='22023'; end if;
 perform pg_catalog.pg_advisory_xact_lock(18963294);
 if exists(select 1 from li_private.progress where login_hash=pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8'))) then
  raise exception 'Code already exists' using errcode='23505';
 end if;
 if (select count(*) from li_private.progress)>=2000 then raise exception 'Free capacity reached' using errcode='54000'; end if;
 insert into li_private.progress(login_hash) values(pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')));
 return pg_catalog.jsonb_build_object('revision',0);
end $$;

create or replace function public.li_progress_load(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb;
begin
 if p_code is null or p_code !~ '^[0-9]{40}$' then raise exception 'Invalid code' using errcode='22023'; end if;
 select pg_catalog.jsonb_build_object('tasks',tasks,'revision',revision) into result
 from li_private.progress where login_hash=pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8'));
 if result is null then raise exception 'Unknown code' using errcode='P0002'; end if;
 return result;
end $$;

create or replace function public.li_progress_save(p_code text,p_revision bigint,p_tasks jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare result jsonb; task_id text;
begin
 if p_code is null or p_code !~ '^[0-9]{40}$' or p_revision is null or p_revision<0 or p_tasks is null or pg_catalog.jsonb_typeof(p_tasks)<>'object' or pg_catalog.octet_length(p_tasks::text)>32768 then
  raise exception 'Invalid progress' using errcode='22023';
 end if;
 for task_id in select pg_catalog.jsonb_object_keys(p_tasks) loop
  if task_id !~ '^([0-9]{5,18}|form-[A-Za-z0-9]{4,32})$' or pg_catalog.jsonb_typeof(p_tasks->task_id)<>'object' then raise exception 'Invalid task' using errcode='22023'; end if;
 end loop;
 update li_private.progress set tasks=p_tasks,revision=revision+1,updated_at=pg_catalog.now()
 where login_hash=pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8')) and revision=p_revision
 returning pg_catalog.jsonb_build_object('revision',revision) into result;
 if result is null then
  if not exists(select 1 from li_private.progress where login_hash=pg_catalog.sha256(pg_catalog.convert_to(p_code,'UTF8'))) then raise exception 'Unknown code' using errcode='P0002'; end if;
  raise exception 'Concurrent update, reload first' using errcode='40001';
 end if;
 return result;
end $$;
revoke all on function public.li_progress_create(text) from public;
revoke all on function public.li_progress_load(text) from public;
revoke all on function public.li_progress_save(text,bigint,jsonb) from public;
grant execute on function public.li_progress_create(text) to anon,authenticated;
grant execute on function public.li_progress_load(text) to anon,authenticated;
grant execute on function public.li_progress_save(text,bigint,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
commit;
