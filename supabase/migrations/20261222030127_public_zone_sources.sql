-- Moves the source text of the 38 public places out of what members see and into admin.zone_checks.
with raw as (
  select id, trim(regexp_replace(description, '( · )?출처:.*$', '')) as detail,
    substring(description from '출처: (.*) 공공데이터') as inst,
    substring(description from '\((\d{4}-\d{2}-\d{2}) 기준\)')::date as dt
  from public.smoking_zones where created_by is null and description like '%출처: %'
), u as (
  update public.smoking_zones z set
    kind = case when r.detail like '개방형%' then 'open' when r.detail ~ '^(밀폐형|폐쇄형)' then 'booth' else 'unknown' end,
    city = replace(split_part(r.inst, ' ', 1), '세종시', '세종'),
    district = nullif(split_part(r.inst, ' ', 2), ''),
    address = nullif(regexp_replace(r.detail, '^(개방형|밀폐형|폐쇄형)( · )?', ''), ''),
    verified_on = r.dt, description = null
  from raw r where z.id = r.id returning z.id
)
insert into admin.zone_checks (zone_id, source_name, source_url, source_date, license, grade)
select r.id, r.inst || ' 공공데이터', 'https://www.data.go.kr/data/' || s.ds || '/fileData.do', r.dt, '이용허락범위 제한 없음', 'B'
from raw r join u on u.id = r.id join (values
  ('서울 용산구', '15073796'), ('서울 구로구', '15069274'), ('인천 미추홀구', '15029170'), ('인천 서구', '15029136'),
  ('경기 군포시', '15122343'), ('경기 수원시', '15099748'), ('경기 안양시', '15060926'), ('서울 노원구', '15078097'),
  ('서울 동작구', '15049031'), ('세종시', '15029191'), ('울산 남구', '15029166')) as s (inst, ds) on s.inst = r.inst;
