# 공공 흡연구역 데이터

2026-12-22에 `smoking_zones`에 38곳을 추가했습니다. SQL: [public-smoking-zones.sql](public-smoking-zones.sql)

전국을 합친 공식 파일은 찾지 못했습니다. 지자체별 파일만 있어서 **수도권 일부·세종·울산만** 들어 있습니다.

## 출처

모두 공공데이터포털, 이용허락범위 제한 없음입니다.

| 지자체 | 기준일 | 건수 |
|---|---|---|
| [서울 용산구](https://www.data.go.kr/data/15073796/fileData.do) | 2026-09-17 | 7 |
| [서울 구로구](https://www.data.go.kr/data/15069274/fileData.do) | 2026-05-13 | 1 |
| [인천 미추홀구](https://www.data.go.kr/data/15029170/fileData.do) | 2026-08-14 | 2 |
| [인천 서구](https://www.data.go.kr/data/15029136/fileData.do) | 2026-06-08 | 3 |
| [경기 군포시](https://www.data.go.kr/data/15122343/fileData.do) | 2026-03-17 | 5 |
| [경기 수원시](https://www.data.go.kr/data/15099748/fileData.do) | 2026-03-20 | 1 |
| [경기 안양시](https://www.data.go.kr/data/15060926/fileData.do) | 2026-05-31 | 5 |
| [서울 노원구](https://www.data.go.kr/data/15078097/fileData.do) | 2026-04-03 | 9 |
| [서울 동작구](https://www.data.go.kr/data/15049031/fileData.do) | 2026-05-11 | 1 |
| [세종시](https://www.data.go.kr/data/15029191/fileData.do) | 2026-11-23 | 3 |
| [울산 남구](https://www.data.go.kr/data/15029166/fileData.do) | 2026-02-09 | 1 |

용산구·미추홀구는 CSV에 날짜 열이 없어 파일명의 날짜를 썼습니다.

## 고른 기준

- 기준일이 2026년이고 파일에 위도·경도가 있음
- 누구나 지상에서 갈 수 있는 곳(역 광장, 보도, 공원, 터미널, 공공청사)
- 좌표를 OpenStreetMap 주소로 되돌려 관할 구역과 맞는지 확인

## 고치거나 뺀 것

- 군포시: 원본의 위도·경도 열이 서로 바뀌어 있어 바로잡음
- 안양시: 범계역 2번 출구, 금강스마트빌딩은 경도가 틀려 제외. KT동안지사는 사옥이라 제외
- 용산구·구로구: 건물 옥상, 사내 시설 제외. 고척돔은 6곳이 건물 좌표 하나로 되어 있어 제외
- 부산 서구(2026-10-20): 실내 업소가 대부분이고 건물 주소 좌표뿐이라 제외
- 영등포구(2023-12-12): 오래됐고 좌표 오류가 있어 제외
- 노원구: 육군사관학교 안은 제외. 설치년월이 기준일보다 늦은 행이 있어 설치 시기는 쓰지 않음

현장 확인은 하지 않았습니다. 신도림역 좌표는 소수점 4~5자리라 십여 미터 오차가 있을 수 있습니다.

## 운영

- 관리자는 Supabase Table Editor에서 schema를 `admin`으로 바꿔 봅니다. `summary`는 전체 숫자, `todo`는 할 일, `zones`는 목록과 로드뷰 링크입니다. `admin` schema를 API 노출 스키마에 넣지 않습니다.
- 앱에는 `smoking_zones.status = 'open'`인 곳만 보입니다. 없어진 곳은 지우지 말고 `closed`, 감출 곳은 `hidden`으로 바꿉니다.
- 출처와 확인 결과는 `admin.zone_checks`에 적습니다. 앱에는 보이지 않습니다. 표시 의무가 있는 자료는 넣기 전에 저작권 화면(`info.licenses`)에 먼저 적습니다.
- `verified_on`은 자료의 기준일입니다. 현장을 확인한 날이 아닙니다.
- `created_by`가 비어 있으면 회원은 수정·삭제할 수 없습니다.
- 60m 안에서 3분 머물면 기록 후보가 생깁니다. 역 광장에서 기다리기만 해도 생길 수 있습니다.
- DB 구조는 `supabase/migrations`에 있습니다. 정리 전 원본은 `admin.backup_smoking_zones_20261222`입니다.
