-- 15 places from the official Seoul list whose position is known to about 40 m, plus corrections to existing ones.
with d (title, kind, district, address, lat, lon, err, grade, roadview, position, memo) as (values
  ('장교빌딩 앞 흡연구역', 'open', '중구', '중구 삼일대로 363', 37.567463, 126.987424, 15, 'A', 'confirmed', '추정', '촬영 2026-06. 삼일대로 서쪽 보도, 지붕에 SMOKING ZONE 글자가 있는 쉼터 좌표는 카카오 로드뷰를 보고 추정(약관 미확인).'),
  ('명동 하나플레이파크 옆 흡연구역', 'open', '중구', '중구 을지로2가 199-80', 37.565281, 126.984302, 15, 'B', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '표지를 못 읽음. 촬영 2026-06. 반투명 칸막이 주변에 사람들이 모여 있음'),
  ('서울역 8번 출구 흡연부스', 'booth', '중구', '중구 남대문로5가 520', 37.55625, 126.9735, 15, 'B', 'unavailable', '추정', '표지를 못 읽음. 촬영 2026-06. 초록 지붕 유리 부스 안에 사람들이 있음. 좌표는 이 부스 자리로 추정 좌표는 카카오 로드뷰를 보고 추정(약관 미확인).'),
  ('을지로입구역 7·8번 출구 사이 흡연구역', 'open', '중구', '중구 을지로 30', 37.565724, 126.982355, 10, 'B', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '표지를 못 읽음. 촬영 2026-06. 출구 옆 불투명 유리 칸막이'),
  ('성수역 3번 출구 흡연부스', 'booth', '성동구', '성동구 성수동2가 276-5', 37.544153, 127.056917, 40, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '촬영 2026-07. 가장 가까운 지점에서 일부 방향만 봤고 보이지 않음(없다는 뜻은 아님)'),
  ('성수역 2번 출구 흡연구역', 'open', '성동구', '성동구 성수동2가 289-30', 37.544426, 127.057032, 40, 'B', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '촬영 2026-07. 가장 가까운 지점에서 일부 방향만 봤고 보이지 않음(없다는 뜻은 아님)'),
  ('구의역 3번 출구 하부 흡연부스', 'booth', '광진구', '광진구 아차산로 384-1', 37.53727, 127.087101, 40, 'B', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '촬영 2026-06. 가장 가까운 지점에서 일부 방향만 봤고 보이지 않음(없다는 뜻은 아님)'),
  ('청량리역 선상광장 흡연부스', 'booth', '동대문구', '동대문구 왕산로 214', 37.581771, 127.048408, 20, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '로드뷰 미확인(이 지점은 열어 보지 못함)'),
  ('성북구의회 주차장 흡연부스', 'booth', '성북구', '성북구 성북구의회 1층 주차장', 37.596853, 127.026276, 40, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '로드뷰 미확인(이 지점은 열어 보지 못함)'),
  ('교직원공제회관 앞 흡연구역', 'open', '영등포구', '영등포구 여의도동 35-3', 37.522248, 126.925397, 15, 'B', 'unavailable', '추정', '표지를 못 읽음. 촬영 2026-07. 회관 앞 보도에 담배 모양 같은 그림판이 달린 검은 부스와 사람들. 좌표는 이 부스 자리로 추정 좌표는 카카오 로드뷰를 보고 추정(약관 미확인).'),
  ('사당역 1·2번 출구 사이 흡연구역', 'open', '서초구', '서초구 사당역 1~2번 출구 보도', 37.476098, 126.982105, 30, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '촬영 2026-07. 가장 가까운 지점에서 일부 방향만 봤고 보이지 않음(없다는 뜻은 아님)'),
  ('강남역 7·8번 출구 사이 흡연구역', 'open', '서초구', '서초구 서초동 1319-5 앞', 37.49732, 127.027393, 35, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '표지를 못 읽음. 촬영 2026-06. 반투명 유리 칸막이가 길게 있음'),
  ('방배역 3번 출구 흡연구역', 'open', '서초구', '서초구 방배로 80', 37.481682, 126.997345, 40, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '가까운 지점의 촬영분이 오래돼(연도 판독 불확실) 쓸 수 없음'),
  ('파스텔시티 동측 흡연구역', 'open', '서초구', '서초구 방배천로 11', 37.477639, 126.982705, 30, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '촬영 2026-07. 가장 가까운 지점에서 일부 방향만 봤고 보이지 않음(없다는 뜻은 아님)'),
  ('논현로 71 평가옥 앞 흡연구역', 'open', '서초구', '서초구 논현로 71', 37.476164, 127.045798, 40, 'A', 'unavailable', 'OpenStreetMap(ODbL, 저작권 화면에 표시)', '로드뷰 미확인(이 지점은 열어 보지 못함)')
), z as (
  insert into public.smoking_zones (id, title, address, latitude, longitude, kind, city, district, verified_on)
  select gen_random_uuid(), title, address, lat, lon, kind, '서울', district, '2026-09-10' from d
  returning id, title
)
insert into admin.zone_checks (zone_id, source_name, source_url, source_date, license, grade, roadview, coordinate_error_m, memo)
select z.id, '서울시 공공 실외 흡연시설 현황(OA-22191)', 'https://data.seoul.go.kr/dataList/OA-22191/F/1/datasetView.do', '2026-09-10',
  '목록: 이용허락범위 제한 없음. 위치: ' || d.position, d.grade, d.roadview, d.err, d.memo
from z join d using (title);

update public.smoking_zones set status = 'hidden' where id = 'e96d32c5-59fb-5d3f-b415-584fd5c1676a';
update admin.zone_checks set grade = 'C', roadview = 'not_found', coordinate_error_m = 230, checked_at = now(),
  memo = '숨김. 원본 좌표가 역 서쪽 도로라 실제 1번 출구와 약 230m 떨어짐. 1번 출구 앞 로드뷰(2025-06)에서도 안 보임. 맞는 위치를 찾으면 status를 open으로 바꿀 것.'
where zone_id = 'e96d32c5-59fb-5d3f-b415-584fd5c1676a';

update public.smoking_zones set latitude = 37.507898, longitude = 126.8917 where id = 'e711abea-eeac-58cc-ba27-f499232e8a7e';
update admin.zone_checks set coordinate_error_m = 60, checked_at = now(),
  memo = '원본 좌표가 역 북쪽으로 약 130m 어긋나 남측광장 2·3번 출구 사이로 옮김(OpenStreetMap 참고). 현장 확인 필요.'
where zone_id = 'e711abea-eeac-58cc-ba27-f499232e8a7e';

update public.smoking_zones set latitude = 37.553273, longitude = 126.972949 where id = 'effb9219-eb08-528c-ba99-bf5df9c004ee';
update admin.zone_checks c set grade = 'A', roadview = 'confirmed', coordinate_error_m = 15, checked_at = now(), memo = v.memo
from (values
  ('effb9219-eb08-528c-ba99-bf5df9c004ee'::uuid, '카카오 로드뷰 2026-06에서 SMOKING ZONE 표지를 읽음(panoid 1212372093, pan 45). 로드뷰를 보고 약 20m 옮김(약관 미확인).'),
  ('4b3998b8-9c4e-579b-b8a6-6a98b7aaf1d6'::uuid, '카카오 로드뷰 2026-07에서 SMOKING ZONE 표지를 읽음(panoid 1212774788, pan 240).'),
  ('dada951d-2443-57e2-a31e-151425fe676f'::uuid, '카카오 로드뷰 2025-06에서 SMOKING ZONE 표지를 읽음(panoid 1197629781, pan 127).')
) as v (id, memo) where c.zone_id = v.id;
