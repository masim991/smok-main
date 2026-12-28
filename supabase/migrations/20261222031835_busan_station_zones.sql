with d (title, address, lat, lon, grade, roadview, memo) as (values
  ('부산역 광장 북쪽 흡연부스', '부산역 5·6번 출구 방향', 35.11572, 129.04156, 'A', 'confirmed',
   '카카오 로드뷰 2025-11 촬영분에서 흡연구역 표지를 읽음(panoid 1202438476, pan 138). 기사에는 부스 2곳이라고만 있고 위치는 없음. 좌표는 로드뷰와 OpenStreetMap으로 추정.'),
  ('부산역 광장 남쪽 흡연부스', '부산역 1번 출구 방향', 35.11433, 129.04116, 'B', 'unavailable',
   '카카오 로드뷰 2025-10 촬영분에 북쪽과 같은 모양의 부스가 보이지만 표지는 못 읽음(panoid 1202165152, pan 77). 광장에 북쪽 한 곳뿐이라는 블로그 글도 있음. 표지 확인 필요. 좌표는 로드뷰와 OpenStreetMap으로 추정.')
), z as (
  insert into public.smoking_zones (id, title, address, latitude, longitude, kind, city, district, verified_on)
  select gen_random_uuid(), title, address, lat, lon, 'booth', '부산', '동구', '2026-10-28' from d
  returning id, title
)
insert into admin.zone_checks (zone_id, source_name, source_url, source_date, license, grade, roadview, coordinate_error_m, memo)
select z.id, '부산일보(코레일 계획 보도)', 'https://www.busan.com/view/busan/view.php?code=2026102818371440805', '2026-10-28',
  '위치는 OpenStreetMap 참고(ODbL, 저작권 화면에 표시)', d.grade, d.roadview, 15, d.memo
from z join d using (title);
