# Smok

피운 담배를 기록하고, 줄이거나 끊는 목표를 관리하고, 근처 흡연구역을 찾는 앱입니다.

- 대상: **Android, iOS**. 웹은 개발 중 화면을 미리 보는 용도이며 출시 대상이 아닙니다.
- 언어: 한국어, 영어
- 기술: Expo 54, React Native 0.81, TypeScript, Supabase
- 상태: 개발 중입니다. Android 에뮬레이터로 확인하고 있으며, iOS와 실제 휴대폰 검증은 남아 있습니다.

## 기능

| 화면 | 할 수 있는 것 |
| --- | --- |
| 홈 | 오늘 개비 수와 마지막 기록 시각 보기, 한 번 눌러 기록, 자동으로 찾은 기록 확인 |
| 기록 | 날짜별 기록 추가·수정·삭제와 되돌리기, 기분·상황·장소 남기기 |
| 목표 | 하루 한도, 7일·30일 연속 안 피우기 |
| 통계 | 주·월별 개비 수, 지난주 넘겨 보기, 많이 피우는 시간대 |
| 장소 | 흡연구역 지도와 목록, 길찾기, 틀린 정보 제보, 한곳에 오래 머물 때 알림 |
| 설정 (홈 오른쪽 위 톱니바퀴) | 닉네임, 알림, 감지 방식, 화면 밝기, 언어, 로그아웃, 계정 삭제 |

탭 화면은 로그인해야 쓸 수 있습니다. 기록은 휴대폰에 먼저 저장하고 서버와 맞추므로 인터넷이 끊겨도 남길 수 있습니다. 두 기기에서 같은 기록을 다르게 고치면 덮어쓰지 않고 어느 쪽을 남길지 묻습니다.

## 시작하기

Node.js와 npm이 필요합니다. Node.js 22.14에서 확인했습니다.

```powershell
npm ci
npm run android
```

`npm run android`는 앱을 빌드해 에뮬레이터나 연결된 휴대폰에 설치합니다. Android Studio(Android SDK)가 필요합니다. iOS는 macOS에서 `npm run ios`를 사용합니다. 네이티브 모듈을 쓰므로 Expo Go에서는 실행되지 않습니다.

| 명령 | 하는 일 |
| --- | --- |
| `npm start` | 개발 서버 시작 (앱을 이미 설치했을 때) |
| `npm run typecheck` | 타입 검사 |
| `npm run lint` | 코드 규칙 검사 |
| `npm test` | 테스트 |
| `npm run build:web` | 미리보기용 웹 빌드 |

- PowerShell이 `npm.ps1` 실행을 막으면 `npm` 대신 `npm.cmd`를 사용합니다.
- `android/`와 `ios/`는 `app.json`에서 만들어지는 폴더라 git에 넣지 않습니다.
- 지도는 Android가 MapLibre와 OpenFreeMap, iOS가 Apple 지도입니다. 둘 다 API 키가 필요 없습니다.

### Mac 없이 iPhone에서 확인하기

**시뮬레이터 (무료):** GitHub의 [iOS simulator](.github/workflows/ios.yml) 작업이 macOS에서 앱을 빌드하고 가짜 계정으로 화면을 찍습니다. 네이티브 설정을 바꾼 PR에서 자동으로 돌고, Actions 탭에서 직접 돌릴 수도 있습니다. 결과 화면은 작업의 `ios` 파일에 있습니다.

**실제 iPhone:** 유료 Apple 개발자 계정과 Expo 계정이 필요합니다. 로그인은 직접 해야 합니다.

1. `app.json`의 `ios.bundleIdentifier`를 앞으로 쓸 고유한 앱 ID로 바꿉니다. 지금 값은 임시입니다.
2. `npx eas-cli init`으로 Expo 프로젝트와 연결합니다.
3. `npx eas-cli device:create`가 주는 주소를 iPhone의 Safari로 열고, 받은 프로파일을 설정 앱에서 설치합니다.
4. `npx eas-cli build --platform ios --profile preview`로 빌드하고, 끝나면 나오는 QR 코드로 설치합니다.
5. 앱이 열리지 않으면 iPhone 설정의 개인정보 보호 및 보안에서 개발자 모드를 켭니다.

자세한 내용은 [Expo 내부 배포 문서](https://docs.expo.dev/build/internal-distribution/)에 있습니다.

## 폴더

| 폴더 | 내용 |
| --- | --- |
| `app/` | 화면과 경로 (Expo Router) |
| `components/` | 화면 부품. 공통 부품은 `components/ui/` |
| `components/contexts/` | 기록·목표 데이터와 동기화 |
| `components/services/` | 알림, 위치(앱을 닫아도 도는 머문 시간 계산 포함) |
| `contexts/` | 로그인, 설정, 테마, 감지, 머문 시간 |
| `lib/` | 날짜·목표·통계 계산, 동기화 규칙, 휴대폰 저장, Supabase 연결 |
| `locales/` | 한국어·영어 문구. 두 파일의 키는 같아야 합니다 |
| `supabase/` | 데이터베이스 변경 SQL, 계정 삭제 함수 |
| `tests/` | 자동 테스트 (Vitest) |
| `tools/smoke-model/` | 흡연 감지 모델을 PC에서 다시 학습하고 시계 녹음으로 확인하는 도구. 모델은 아직 앱 기능에 연결되지 않음 |
| `tools/build-pages.mjs` | 스토어에 필요한 개인정보 처리방침과 계정 삭제 안내 웹페이지를 앱 문구로 만듦 |
| `docs/` | 조사와 설계 기록 |

전역 상태는 [app/_layout.tsx](app/_layout.tsx)에서 `Theme → Auth → Settings → Data → Detection → LocationStay` 순서로 감쌉니다. 안쪽은 바깥쪽을 쓸 수 있습니다.

## 서버 (Supabase)

연결 주소와 공개용 키는 `app.json`의 `extra`(`supabaseUrl`, `supabaseAnonKey`)에서 읽습니다. 서버 관리자 키(`service_role`)는 앱이나 저장소에 넣지 않습니다.

앱이 쓰는 표는 `entries`(기록), `goals`(목표), `smoking_zones`(흡연구역), `zone_reports`(제보)입니다. 계정 삭제는 [delete-user](supabase/functions/delete-user/index.ts) 함수가 처리합니다.

`supabase/migrations/`에는 2026-12-22 이후의 변경만 있습니다. 기본 표를 만드는 SQL은 없으므로 이 폴더만으로 새 서버를 만들 수는 없습니다.

## 흡연구역 정보

지자체 공개 자료를 바탕으로 한 공식 흡연구역 54곳이 들어 있습니다(2026-12-28 기준). 서울·경기·인천·부산·세종·울산의 일부이며 전국 자료가 아닙니다. 영어 이름은 직접 번역한 것이라 시설의 공식 표기와 다를 수 있습니다. 출처는 [흡연구역 데이터](docs/smoking-zone-data.md)에 있습니다.

## 출시 전에 휴대폰에서 확인할 것

| 영역 | 확인할 내용 |
| --- | --- |
| 계정 | 로그인·로그아웃, 계정별 기록 분리, 계정 삭제 후 서버에 자료가 남지 않는지 |
| 기록 | 추가·수정·삭제 후 앱 재시작, 오프라인 기록 후 재연결, 자정과 시간대 변경 |
| 목표·통계 | 하루 한도 초과, 연속 일수, 주·월 경계의 합계 |
| 동기화 | 두 기기에서 같은 기록 수정·삭제 |
| 위치·알림 | 권한 거부와 허용, 머문 시간 알림, 앱을 닫은 뒤의 알림, 하룻밤 배터리 사용량 |
| 지도 | 구역 조회, 길찾기, 제보 |
| 접근성 | TalkBack·VoiceOver, 큰 글씨 |

## 문서

- [흡연구역 데이터](docs/smoking-zone-data.md)
- [웨어러블로 흡연을 알아볼 수 있나](docs/wearable-feasibility.md)
- [Phase 4 참고 자료 조사](docs/phase4-reference-research.md)
- 지난 단계 기록: [Phase 0](docs/phase0-baseline.md) · [Phase 1](docs/phase1-safety.md) · [Phase 2](docs/phase2-structure-performance.md) · [Phase 3](docs/phase3-ux-proposal.md) · [서버 계약](docs/server-contract.md) · [원격 삭제 정책 제안](docs/remote-deletion-policy-proposal.md). 작성 당시 기준이라 지금 코드와 다를 수 있습니다.
