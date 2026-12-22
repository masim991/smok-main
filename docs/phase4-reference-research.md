# Phase 4 레퍼런스 조사: 금연·흡연 감소 앱

조사일: 2026-12-16. [Phase 4 기획 초안](phase4-upgrade-plan-draft.md)의 구조·디자인 결정을 돕기 위한 자료입니다. Smok의 기능(기록, 목표, 통계, 흡연구역 지도, 위치 체류 감지, 오디오·웨어러블 감지)과 겹치는 레퍼런스를 우선 모았습니다.

**자료의 한계:** 상당수는 앱스토어 소개, 회사 발표, 회사 소속 연구자의 논문입니다. 날짜가 2016~2022년인 자료가 많습니다. ScreensDesign 화면 분석은 원문이 아니라 사이트가 제공한 요약을 읽었습니다. Medium UX 사례 글 2개와 포트폴리오 1개는 접근이 막혀(403, 삭제) 읽지 못했습니다. Dribbble은 이미지 목록뿐이라 설계 근거를 확인하지 못했습니다. 국내 디지털치료제 일정은 언론 보도 기준입니다.

## 1. 레퍼런스 지도

| 분류 | 레퍼런스 | 상태 | Smok과 겹치는 점 |
| --- | --- | --- | --- |
| 일반 앱 | Smoke Free | 출시 | 기록, 갈망 일지, 배지, 일일 미션 |
| 일반 앱 | Kwit | 출시(구독) | 대시보드 카드, 갈망 대처, 게임 요소 |
| 일반 앱 | QuitNow | 출시 | 단순한 화면, 커뮤니티, 마일스톤 |
| 일반 앱 | QuitSure | 출시(구독) | 일별 프로그램, 지표 카드, 기록 입력 |
| 일반 앱 | Quit Genius | 출시 | 상황·기분 기록, 대처 도구함 |
| 공공 앱 | NHS Quit Smoking (영국) | 출시(무료) | 4주 프로그램, 갈망 팁, 성공 사례 |
| 공공 앱 | quitSTART / QuitGuide (미국 NCI) | 출시(무료) | 갈망 게임, 배지, 갈망 시점 반영 계획 |
| 공공 프로그램 | EX Program (Truth Initiative) | 출시(후원 기반) | 코치 채팅, 문자 프로그램, 커뮤니티 |
| 국내 공공 | 금연길라잡이 (보건복지부·한국건강증진개발원) | 출시(무료) | 보건소·금연상담전화(1544-9030) 연결 |
| 국내 민간 | 금연ON, 노코틴, QuitSure 한국어판 등 | 출시 | 비대면 클리닉, 위치 기반 금연센터 추천 |
| 의료(DTx) | CureApp SC (일본) | 2020년 허가, 보험 적용 | 환자 앱 + 의사용 앱 + CO 측정기 |
| 의료(DTx) | 닥터진 니코지니 (이너웨이브, 국내) | 확증임상·혁신의료기기 통합심사 보도 | AI 챗봇, 인지행동·동기강화 치료 |
| 의료 연구 | NICO-THERA (서울성모병원) | 예비 RCT (JMIR mHealth 2025) | VR + 모바일 앱 |
| 기기 연동 | Pivot (Carrot Inc.) | 출시, FDA 허가 CO 센서 | 센서 값을 색으로 피드백, 6단계 프로그램 |
| 감지 연구 | Q Sense (Cambridge·UCL) | 연구 시제품 (2016) | **위치 학습 + 지오펜스 지원 메시지** |
| 감지 연구 | SmokeBeat (Somatix) | 2016~2018 연구, 현재 상태 불명 | **스마트워치 동작으로 흡연 감지** |
| 공공 데이터 | 자치구 흡연부스 현황 (data.go.kr) | 공개 | **흡연구역 지도 데이터** |

## 2. 주요 레퍼런스 세부 구조

### Smoke Free
- **기능:** 아낀 돈·피우지 않은 개비 계산, 금연 경과 달력, 배지 점수판, 건강 진행 표시, 금연일부터 한 달간 일일 미션
- **갈망 일지:** 빈도, 강도, 장소, 유발 요인을 기록하고 그래프로 보여줍니다.
- **알림:** 미션 기간에 매일 한 번 푸시를 보냅니다(기본 오전 8시, 사용자가 변경 가능). 12주 후 설문 알림을 한 번 보냅니다.
- **근거:** 미션이 있는 전체 버전과 없는 축소 버전을 비교한 RCT(n=28,112)가 있습니다. 전체 버전의 금연 응답이 더 높았지만, 추적 응답률이 낮아 확신은 제한적입니다.
- **행동 변화 기법:** 비흡연자 정체성 강화, 금연 보상(칭찬, 가상 상품, 아낀 돈), 흡연 신호를 피하도록 일상 바꾸기, 약물 사용 안내

### Kwit
- **구성:** Explore, My goals, Trophies. 대시보드는 지표 카드(아낀 돈, 늘어난 기대 수명 등)로 구성됩니다.
- **온보딩:** 마스코트와 대화하는 형식의 27단계입니다. 이름, 자신감 슬라이더, 1년 예상 효과 카드 4장을 보여준 뒤 결제 화면이 나옵니다.
- **갈망 대처:** Calm, Energy, Heal, Focus 4가지 그라데이션 카드로 된 호흡 안내가 있습니다. 갈망을 기록할 때 강도, 감정, 상황을 단계별로 입력합니다.
- **게임 요소:** 트로피(예: 37개 중 4개), XP, 아바타, 매일 기분·자신감 체크인
- **분석 글의 지적:** 온보딩이 길어 이탈 위험이 있습니다. 대시보드가 빽빽해서 "간단 모드"가 필요하다는 의견이 있습니다.

### QuitSure
- 홈이 일별 프로그램(모듈·과제)입니다. 대시보드에 지표 카드 4장, 기록 차트, 개비 입력, "프로그램 이어하기" 버튼이 있습니다.
- 온보딩이 긴 설문이고, 결제 화면에 10분 카운트다운이 있습니다. 2일차 이후 모듈은 잠겨 있습니다.
- **분석 글의 지적:** 온보딩이 길고, 잠긴 모듈과 화면 녹화 차단 팝업 때문에 사용 흐름이 끊깁니다.

### Quit Genius
- 온보딩 첫 질문이 "끊고 싶다 / 고민 중"이라는 준비 단계입니다. 홈은 일일 과제 타임라인입니다.
- 흡연할 때 기분과 상황을 함께 기록해 패턴을 찾습니다. 대처 도구함(주제별 오디오 명상, 영상, 연습)이 있습니다.
- 직접 그린 일러스트와 친근한 분위기가 특징입니다.

### Q Sense — 위치 기능의 가장 가까운 선행 사례
- **1단계 (학습):** "피우는 중" 버튼을 누르고 기분, 스트레스, 갈망 강도, 상황(집·일·모임·기타), 함께 있는 사람을 답합니다. 같은 장소에서 4번 넘게 기록되면 **반경 100m 지오펜스**가 만들어집니다.
- **2단계 (금연 28일):** 지오펜스에 들어가거나 **5분 이상 머물면** 지원 메시지를 보냅니다. 3시간 더 머물 때마다 다시 보냅니다. 위치는 15분마다 기록합니다.
- **결과(n=15):** 위치 정확도 평균 32m. 지오펜스 알림의 약 50%가 30분 안에 열렸습니다. 기록을 빠뜨린 날이 적어도 56%였습니다(잊음, 휴대폰 없음, 운전, 사회적 불편).
- **사용자 의견:** 메시지가 오히려 흡연을 떠올리게 한다는 의견이 있었습니다. "이동 중" 설정을 원했습니다.
- **저자 제안:** 기록 알림, 지나간 일을 나중에 기록하기, 지도로 기록하기, 짧은 입력, 메시지 종류 선택, 사람(상담사) 연결

### SmokeBeat
- 스마트워치 가속도계·자이로로 손을 입에 가져가는 동작 중 흡연을 구분해 자동 기록합니다.
- 소규모 연구에서 감지율 80% 이상이 보고됐습니다. 실험실 100%는 회사 발표입니다. iOS 앱은 2016년 이후 업데이트가 확인되지 않습니다.

### Pivot
- CO 호흡 센서 값을 **초록(비흡연) / 노랑(진행 중) / 빨강(흡연)**으로 보여줍니다. 6단계 앱 프로그램, 문자 코칭, 니코틴 대체제, 커뮤니티로 구성됩니다.
- 회사 연구에서 센서 지급 여부만으로는 금연 성공에 차이가 없었습니다. 센서는 참여를 높이는 도구로 설계됐습니다.

### CureApp SC
- 환자 앱(일기, 교육 영상, AI 채팅 간호사) + 의사용 PC 앱 + 휴대용 CO 측정기로 구성됩니다. 의사가 처방 코드를 주면 활성화되고, 일본 보험이 적용됩니다.
- 다기관 RCT에서 표준 치료에 더했을 때 장기 금연율이 올랐습니다.

### 국내
- **금연길라잡이:** 국가금연지원서비스 안내·예약, 맞춤 프로그램, 전문가 채팅, 보건소 금연클리닉과 1544-9030 바로 연결
- **니코지니:** AI 챗봇, 인지행동·동기강화 치료. 식약처 확증임상 승인과 혁신의료기기 통합심사 통과가 보도됐습니다(공식 발표 원문은 미확인).
- **식약처:** 니코틴사용장애를 포함한 7개 질환의 디지털치료기기 임상 가이드라인을 개정했습니다(MCID 기준).

### 흡연구역 공공 데이터
- 마포·광진·양천구 등이 흡연부스 현황을 공개합니다(주소, 형태, 면적, 설치연도 등). 서울 전체 통합 데이터는 확인되지 않았고, 자치구마다 항목과 갱신 주기가 다릅니다.
- 한강공원 흡연구역 35곳·부스 37곳 계획(2023년 무렵 보도), 성동구 스마트 흡연부스 사례

## 3. 디자인 요소 모음

| 요소 | 사례 | 관찰 |
| --- | --- | --- |
| 지표 카드 대시보드 | Kwit, QuitSure, NHS | 가장 흔한 패턴입니다. 카드가 많으면 빽빽하다는 지적이 있습니다. |
| 타임라인·달력 | Smoke Free, Quit Genius, Kwit | 경과일과 일일 과제를 시간 순서로 보여줍니다. |
| 갈망 대처 카드 | Kwit(그라데이션 4장), quitSTART(게임), Quit Genius(오디오) | 즉시 누를 수 있는 큰 카드 형태입니다. |
| 색 상태 표시 | Pivot(초록·노랑·빨강) | 색과 함께 글자 레이블을 써야 접근성을 지킬 수 있습니다. |
| 마스코트·일러스트 | Kwit, Quit Genius | 친근하지만 제작 비용이 크고 온보딩이 길어지기 쉽습니다. |
| 대화형 온보딩 | Kwit, CureApp(AI 간호사), 니코지니(챗봇) | 개인화에 좋지만, 단계가 많으면 이탈이 늘어납니다. |
| 배지·XP·트로피 | Smoke Free, Kwit, quitSTART | 보상 효과가 있지만 죄책감을 주지 않도록 문구를 조심해야 합니다. |
| 일일 미션 + 아침 알림 | Smoke Free | 한 달 한정, 시간 변경 가능 |
| 결제 화면 압박 | QuitSure(카운트다운), Kwit | 피해야 할 패턴입니다. |

## 4. Smok에 주는 시사점 (제안)

| # | 제안 | 근거 | 관련 단계 |
| --- | --- | --- | --- |
| 1 | 홈은 카드 3~4개로 제한합니다: 오늘 기록 / 빠른 기록 / 갈망 대처 / 목표 1개 | Kwit·QuitSure가 빽빽하다는 지적, Phase 3 안 | D3 |
| 2 | 빠른 기록은 한 번 누르면 저장하고, 상황(기분·장소·함께 있는 사람·갈망 강도)은 선택 입력으로 둡니다. "나중에 기록하기"를 추가합니다. | Q Sense의 기록 누락 56%와 짧은 입력 제안, Smoke Free 일지 | S2, D3 |
| 3 | **체류·웨어러블·오디오 감지는 자동 기록 대신 "기록할까요?" 확인 알림을 기본으로 합니다.** | Q Sense는 지오펜스를 지원 메시지에 썼고, 감지 결과를 사실로 단정하지 않는다는 Phase 3 원칙과 맞습니다. | S2 (smok-native-location) |
| 4 | 흡연구역을 기록 위치로부터 학습해 "자주 피우는 장소"로 제안합니다(같은 장소 N회 이상). 메시지 종류 선택과 "이동 중" 끄기를 제공합니다. | Q Sense의 >4회 기록, 100m 반경, 5분 체류, 사용자 의견 | 기능 확장(별도 결정) |
| 5 | 갈망 대처 화면: 호흡 1분, 미루기 타이머, 이유 다시 보기 카드 | Kwit, quitSTART, Quit Genius | D3 |
| 6 | 아낀 돈은 사용자가 갑당 가격을 직접 입력한 경우에만 계산합니다. 건강 회복 수치는 표시하지 않습니다. | 시장 앱은 대부분 표시하지만, Smok의 근거 원칙을 유지합니다. | D3 |
| 7 | 배지는 "기록을 이어간 날"처럼 행동 기반으로 줍니다. 실패를 강조하지 않습니다. | Smoke Free·Kwit, 죄책감 회피 | D4 |
| 8 | 설정·도움말에 금연길라잡이, 보건소 금연클리닉, 1544-9030 연결을 넣습니다. | 국내 공공 서비스와 연결, 사람 연결 제안(Q Sense) | D4 |
| 9 | 지도에 자치구 흡연부스 공공 데이터를 넣는 것을 검토합니다. 데이터 기준일을 표시합니다. | data.go.kr | 별도 결정 (데이터 정합성 필요) |
| 10 | 온보딩은 5단계 이하로 합니다: 준비 단계(줄이기·끊기·고민 중) → 하루 평균 → 목표 → 권한(필요한 것만) → 시작 | Kwit 27단계 지적, Quit Genius 준비 단계 질문 | S2, D3 |
| 11 | 상태 표시는 색 + 글자 + 아이콘을 함께 씁니다. | Pivot 색 코딩, 접근성 | D1, D2 |

의료기기(DTx) 수준의 치료 주장, CO 센서 연동, 코치 채팅은 규제·운영 부담이 커서 이번 범위에서 제외할 것을 제안합니다.

## 4-1. D5 화면 개편에 쓴 디자인 레퍼런스 (2026-12)

원칙만 참고했고 다른 앱의 화면은 복제하지 않았습니다. 파란 브랜드 색과 토큰은 그대로입니다.

| 원칙 | 출처 | 적용한 곳 |
| --- | --- | --- |
| 그래프의 핵심을 글로 먼저 말하고, 데이터를 가장 눈에 띄게, 색에만 의존하지 않게 합니다. | [Apple HIG Charts](https://developer.apple.com/design/human-interface-guidelines/charts) | 통계: 요약 문장, 막대 위 숫자, 그래프 전체를 읽는 접근성 레이블, 추세의 아이콘+글자 |
| 한 화면은 한 가지 일을 하고, 불필요한 터치를 없앱니다. | [토스 단순함](https://toss.im/tossfeed/article/importance-simplicity) | 홈: 오늘 숫자와 "1개비 기록" 한 번 누르기 |
| 빽빽한 대시보드는 부담이 됩니다. | [ScreensDesign Kwit](https://screensdesign.com/showcase/quit-smoking-for-good-kwit) | 홈 카드 3개 유지, 통계의 중복 추세 카드 삭제 |
| 기록 누락이 많습니다(56% 이상의 날). | Q Sense (아래 출처) | 한 번 누르기 기록과 되돌리기, 기록 없음을 "금연 성공"으로 칭찬하지 않기 |

## 5. find-skills로 찾은 추천 스킬 (미설치)

`npx skills find` 결과 중 공식 또는 설치가 많은 것만 골랐습니다. 설치는 따로 승인을 받은 뒤 진행합니다.

| 스킬 | 출처 | 설치 수 | 쓸모 |
| --- | --- | --- | --- |
| `vercel-react-native-skills` | vercel-labs/agent-skills | 312.5K | React Native 성능·구조 기준 |
| `react-native-best-practices` | callstackincubator/agent-skills | 36.1K | RN 모범 사례 (Callstack) |
| `expo-native-ui` / `expo-ui` | expo/skills (Expo 공식) | 46.8K / 44.4K | Expo 네이티브 UI 구성 |
| `expo-dev-client` | expo/skills | 83.3K | 개발용 빌드(실기기 검증 준비) |
| `upgrading-expo` | expo/skills | 42.2K | Expo SDK 업그레이드 |

## 6. 출처

- 일반 앱: [Medical News Today](https://www.medicalnewstoday.com/articles/317633.php), [Healthline](https://www.healthline.com/health/quit-smoking/top-iphone-android-apps), [PlushCare](https://plushcare.com/blog/what-quit-smoking-app-should-you-try), [Kwit App Store](https://apps.apple.com/app/id525441365), [QuitNow App Store](https://apps.apple.com/app/id483994930)
- 화면 분석: [ScreensDesign Kwit](https://screensdesign.com/showcase/quit-smoking-for-good-kwit), [ScreensDesign QuitSure](https://screensdesign.com/showcase/quitsure-quit-smoking-vaping), [DesignRush Quit Genius](https://www.designrush.com/best-designs/apps/quit-genius)
- Smoke Free: [Crane et al. 2019 (PMC6347038)](https://pmc.ncbi.nlm.nih.gov/articles/PMC6347038), [UCL 논문](https://discovery.ucl.ac.uk/10108155/1/Brown_Relative%20effectiveness%20of%20a%20full%20versus%20reduced%20version%20of%20the%20%E2%80%98Smoke%20Free%E2%80%99%20mobile%20application%20for%20smoking%20cessation_VoR.pdf)
- Q Sense: [Naughton et al. 2016 (PMC5045522)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5045522/)
- SmokeBeat: [TechRadar](https://techradar.com/news/this-app-wants-to-one-day-use-your-smartwatch-to-help-you-quit-smoking), [MobiHealthNews](https://www.mobihealthnews.com/content/small-study-wearable-technology-helps-smokers-quit), [PR Newswire](https://prnewswire.com/news-releases/smokebeat-shows-impressive-detection-rate-of-smoking-episodes-in-dalhousie-university-feasibility-study-300736089.html)
- Pivot: [Pivot Journey App Store](https://apps.apple.com/us/app/pivot-journey/id1236893700), [JMIR 2021](https://www.jmir.org/2021/2/e25578), [PMC9732762](https://pmc.ncbi.nlm.nih.gov/articles/PMC9732762)
- CureApp SC: [MobiHealthNews](https://www.mobihealthnews.com/news/asia/cureapp-sc-nicotine-addiction-treatment-app-co-checker-receives-regulatory-approval-japan), [DTx Alliance](https://dtxalliance.org/products/scnicotineaddictiontreatment/), [RCT (PubMed 32195370)](https://pubmed.ncbi.nlm.nih.gov/32195370/)
- 공공 앱: [NHS Quit Smoking](https://apps.apple.com/gb/app/nhs-quit-smoking/id687298065), [quitSTART](https://smokefree.gov/tools-tips/apps/quitstart), [EX Program](https://www.exprogram.com/about-quitting/what-to-know/how-ex-program-works/), [EX Duo](https://apps.apple.com/us/app/ex-duo/id6443547612)
- 국내: [금연길라잡이](https://apps.apple.com/kr/app/%EA%B8%88%EC%97%B0%EA%B8%B8%EB%9D%BC%EC%9E%A1%EC%9D%B4/id612718542?l=en), [금연ON](https://apps.apple.com/us/app/%EA%B8%88%EC%97%B0on-%EB%8B%B9%EC%8B%A0%EC%9D%98-%EB%93%A0%EB%93%A0%ED%95%9C-%EA%B8%88%EC%97%B0%ED%8C%8C%ED%8A%B8%EB%84%88-%EB%B9%84%EB%8C%80%EB%A9%B4-%ED%81%B4%EB%A6%AC%EB%8B%89-%EA%B8%88%EC%97%B0%EC%98%A8/id1542173611?l=ko), [코메디닷컴(니코지니)](https://kormedi.com/1643105/), [한경 머니](https://magazine.hankyung.com/money/article/202607304927c), [SBS Biz(식약처 가이드라인)](https://biz.sbs.co.kr/amp/article/20000333937), [NICO-THERA (JMIR mHealth 2025)](https://mhealth.jmir.org/2025/1/e66411/PDF)
- 공공 데이터: [마포구 흡연부스](https://www.data.go.kr/data/15124883/fileData.do), [data.go.kr 15040511](https://www.data.go.kr/data/15040511/fileData.do), [서울시 한강공원](https://mediahub.seoul.go.kr/archives/2007034), [서울시 스마트 흡연부스](https://mediahub.seoul.go.kr/archives/2013912)
- 스킬: [vercel-labs/skills](https://github.com/vercel-labs/skills), [skills.sh](https://skills.sh/)
