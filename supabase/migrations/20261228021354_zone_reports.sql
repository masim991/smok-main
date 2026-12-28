-- Members tell the administrator that a smoking area is wrong. Nothing on the map changes by itself.

create table public.zone_reports (
  id uuid primary key default gen_random_uuid(),
  zone_id uuid not null references public.smoking_zones (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  reason text not null check (reason in ('gone', 'moved', 'no_smoking', 'other')),
  note text check (char_length(note) between 1 and 300),
  created_at timestamptz not null default now(),
  unique (zone_id, user_id)
);
create index zone_reports_user_id_idx on public.zone_reports (user_id);

comment on table public.zone_reports is '회원이 알려 준 틀린 흡연구역 정보. 앱에서는 쓰기만 돼요. 확인한 제보는 행을 지우면 할 일 목록에서 없어져요.';
comment on column public.zone_reports.reason is '이유: gone=없어짐, moved=위치가 다름, no_smoking=금연, other=기타';
comment on column public.zone_reports.note is '회원이 덧붙인 말';

-- Write only: one report per member and place, under the member's own name, for a place shown on the map.
alter table public.zone_reports enable row level security;
revoke all on public.zone_reports from public, anon, authenticated;
grant insert (zone_id, reason, note) on public.zone_reports to authenticated;
create policy zone_reports_insert on public.zone_reports for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.smoking_zones z where z.id = zone_id and z.status = 'open')
  );

create or replace view admin.todo as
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
from auth.users u left join public.profiles p on p.id = u.id where p.id is null
union all
select '회원 제보: ' || case r.reason when 'gone' then '없어짐' when 'moved' then '위치가 다름' when 'no_smoking' then '금연' else '기타' end,
  z.title || coalesce(' — ' || r.note, ''), coalesce(z.city, '') || ' ' || coalesce(z.district, ''), z.id::text
from public.zone_reports r join public.smoking_zones z on z.id = r.zone_id;
