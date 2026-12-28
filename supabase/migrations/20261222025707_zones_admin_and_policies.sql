-- Smoking zones get structured fields, admin-only provenance lives outside the API, duplicate policies go.
-- Additive for the app already installed: it reads with select=* and writes title, description, latitude, longitude, created_by.

create schema if not exists admin;
comment on schema admin is '관리자 전용. 앱 API로는 볼 수 없어요. Table Editor에서 schema를 admin으로 바꾸면 보여요. 회원 정보가 있으니 API 노출 스키마에 넣지 마세요.';
revoke all on schema admin from public, anon, authenticated;

create table admin.backup_smoking_zones_20261222 as select * from public.smoking_zones;
comment on table admin.backup_smoking_zones_20261222 is '2026-12-22 정리 전 흡연구역 원본. 문제가 없으면 나중에 지워도 돼요.';

-- 1. smoking_zones
alter table public.smoking_zones
  add column kind text not null default 'unknown' check (kind in ('booth', 'open', 'unknown')),
  add column status text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  add column city text,
  add column district text,
  add column address text,
  add column verified_on date,
  add column updated_at timestamptz not null default now(),
  add constraint smoking_zones_coordinates check (latitude between -90 and 90 and longitude between -180 and 180),
  add constraint smoking_zones_title_length check (char_length(title) between 1 and 100);

comment on table public.smoking_zones is '앱 지도에 보이는 흡연구역. status가 open인 곳만 보여요.';
comment on column public.smoking_zones.title is '지도에 보이는 이름';
comment on column public.smoking_zones.description is '사용자가 적은 설명';
comment on column public.smoking_zones.kind is '형태: booth=흡연부스, open=개방형, unknown=모름';
comment on column public.smoking_zones.status is '상태: open=지도에 표시, closed=없어짐, hidden=숨김';
comment on column public.smoking_zones.city is '시·도';
comment on column public.smoking_zones.district is '구·군';
comment on column public.smoking_zones.address is '주소 또는 찾아가는 설명';
comment on column public.smoking_zones.verified_on is '정보 기준일. 앱에 보여요. 관리자만 적을 수 있어요.';
comment on column public.smoking_zones.created_by is '등록한 회원. 비어 있으면 관리자가 넣은 곳이에요.';

create index smoking_zones_created_by_idx on public.smoking_zones (created_by);

create or replace function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
create trigger smoking_zones_updated_at before update on public.smoking_zones
  for each row execute function public.set_updated_at();

alter policy zones_read on public.smoking_zones
  using (status = 'open' or created_by = (select auth.uid()));
-- Members write only these columns, so they cannot mark a place as checked or reopen one the administrator hid.
revoke insert, update on public.smoking_zones from anon, authenticated;
grant insert (id, title, description, latitude, longitude, created_by) on public.smoking_zones to authenticated;
grant update (title, description, latitude, longitude) on public.smoking_zones to authenticated;

-- 2. Provenance and check notes, for the administrator only.
create table admin.zone_checks (
  zone_id uuid primary key references public.smoking_zones (id) on delete cascade,
  source_name text,
  source_url text,
  source_date date,
  license text,
  grade text check (grade in ('A', 'B', 'C')),
  roadview text not null default 'unavailable' check (roadview in ('confirmed', 'not_found', 'unavailable')),
  coordinate_error_m integer,
  memo text,
  checked_at timestamptz not null default now()
);
comment on table admin.zone_checks is '흡연구역마다 어디서 얻은 정보이고 어떻게 확인했는지';
comment on column admin.zone_checks.grade is 'A=공식 자료와 다른 근거가 일치, B=공식 자료만, C=오래됐거나 부정확';
comment on column admin.zone_checks.roadview is '로드뷰: confirmed=봤음, not_found=봤는데 없음, unavailable=아직 못 봄';

create view admin.zones as
select z.city as "시도", z.district as "구군", z.title as "이름",
  case z.kind when 'booth' then '흡연부스' when 'open' then '개방형' else '모름' end as "형태",
  case z.status when 'open' then '표시 중' when 'closed' then '없어짐' else '숨김' end as "상태",
  z.verified_on as "정보 기준일", c.grade as "등급",
  case c.roadview when 'confirmed' then '확인함' when 'not_found' then '안 보임' else '미확인' end as "로드뷰",
  z.address as "주소",
  'https://map.kakao.com/link/roadview/' || z.latitude || ',' || z.longitude as "로드뷰 열기",
  c.source_name as "출처", c.source_url as "출처 주소", c.memo as "메모",
  case when z.created_by is null then '관리자' else '회원' end as "등록", z.updated_at as "수정 시각", z.id
from public.smoking_zones z left join admin.zone_checks c on c.zone_id = z.id
order by z.city, z.district, z.title;

create view admin.todo as
select '로드뷰 확인 필요' as "할 일", z.title as "대상", coalesce(z.city, '') || ' ' || coalesce(z.district, '') as "위치", z.id::text as id
from public.smoking_zones z left join admin.zone_checks c on c.zone_id = z.id
where z.status = 'open' and z.created_by is null and coalesce(c.roadview, 'unavailable') <> 'confirmed'
union all
select '기준일이 1년 지남', z.title, coalesce(z.city, '') || ' ' || coalesce(z.district, ''), z.id::text
from public.smoking_zones z where z.status = 'open' and z.verified_on < current_date - 365
union all
select '회원이 등록함: 내용 확인', z.title, '', z.id::text
from public.smoking_zones z where z.status = 'open' and z.created_by is not null
union all
select '20m 안에 겹친 구역', a.title || ' / ' || b.title, coalesce(a.district, ''), a.id::text
from public.smoking_zones a join public.smoking_zones b on a.id < b.id and a.status = 'open' and b.status = 'open'
where abs(a.latitude - b.latitude) < 0.0002 and abs(a.longitude - b.longitude) < 0.0003
  and sqrt(power((a.latitude - b.latitude) * 111320, 2) + power((a.longitude - b.longitude) * 88000, 2)) < 20
union all
select '프로필 없는 회원', '', '', u.id::text
from auth.users u left join public.profiles p on p.id = u.id where p.id is null;

create view admin.summary as
select '표시 중인 흡연구역' as "항목", count(*) as "수" from public.smoking_zones where status = 'open'
union all select '숨김·없어진 흡연구역', count(*) from public.smoking_zones where status <> 'open'
union all select '회원', count(*) from auth.users
union all select '최근 30일에 기록한 회원', count(distinct user_id) from public.entries where date > now() - interval '30 days'
union all select '흡연 기록', count(*) from public.entries
union all select '진행 중인 목표', count(*) from public.goals where status = 'active'
union all select '남은 할 일', count(*) from admin.todo;

revoke all on all tables in schema admin from public, anon, authenticated;

-- 3. One policy per action, auth.uid() evaluated once per query.
drop policy entries_select on public.entries;
alter policy entries_modify on public.entries to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy goals_select on public.goals;
alter policy goals_modify on public.goals to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy "자신의 프로필 수정 가능" on public.profiles;
alter policy "자신의 프로필 조회 가능" on public.profiles to authenticated using ((select auth.uid()) = id);
alter policy "Insert own profile" on public.profiles with check ((select auth.uid()) = id);
alter policy "Update own profile" on public.profiles
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy triggers_select_own on public.triggers;
drop policy triggers_insert_own on public.triggers;
drop policy triggers_update_own on public.triggers;
drop policy triggers_delete_own on public.triggers;

-- (user_id, date) already serves lookups by user; nothing reads triggers by date alone.
drop index public.triggers_user_id_idx;
drop index public.triggers_date_idx;

-- 4. Sign-up: keeps the nickname, never blocks account creation, not callable through the API.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, nickname, created_at, updated_at)
  values (new.id, new.email, new.raw_user_meta_data ->> 'nickname', new.created_at, new.updated_at)
  on conflict do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

insert into public.profiles (id, email, nickname, created_at, updated_at)
select id, email, raw_user_meta_data ->> 'nickname', created_at, updated_at from auth.users
on conflict do nothing;

-- 5. A private home and a test pin were visible to every member. Hidden, not deleted.
update public.smoking_zones set status = 'hidden'
where id in ('307287e6-1118-4734-a7c6-1c99f7368f27', '6ec50712-4477-48dc-9599-8c1559aa7fbc');
