## 1) 사업 측면

월 2,000원은 활동량이 적은 사용자만 감당한다. 옷 103벌 기준으로 매 요청마다 옷장 전체를 보내므로 글 입력량이 약 5천~1만 단위이고, 사진은 장당 최대 약 4,784단위다(추측). 9월부터 적용되는 Sonnet 5 가격은 입력 100만 단위당 3달러, 출력 15달러다. 월 OOTD 20회·살/말 10회·비교 2회·새 옷 5벌이면 약 1.2~1.7달러, 최근 환율 기준 약 1,800~2,550원이다(추측). 결제 수수료·사진 저장비도 제외한 값이라 유료 이용자가 기능을 제대로 쓰면 적자다. (`src/app/hooks/useItems.ts`, `useBuyOrNot.ts`, `useOotd.ts`, `src/app/api/analyze/route.ts`; [Anthropic 가격](https://www.anthropic.com/news/claude-sonnet-5), [사진 비용 기준](https://platform.claude.com/docs/en/build-with-claude/vision))

돈을 낼 사람은 옷이 많고 충동구매를 줄이려는 소수다. 그러나 핵심 홍보인 "OOTD로 옷장이 저절로 채워진다"는 실제로 구현되지 않았다. 사진 분석은 이미 등록된 옷만 찾고, 없는 옷은 무시한다. (`README.md`, `prd.md` 2.2, `src/app/hooks/useOotd.ts`) 에이클로젯은 이미 기존 옷을 피하는 쇼핑 조언과 주문메일 자동 등록까지 제공한다. ([에이클로젯 앱스토어](https://apps.apple.com/kr/app/id1542311809)) 치명적 위험은 ① 핵심 약속과 실제 기능 불일치 ② 경쟁사의 등록 편의·기능 우위 ③ 이용할수록 구독료보다 비용이 커지는 가격 구조다. 시장 규모 수치는 출처가 없어 사업 판단 근거로 쓸 수 없다. (`prd.md` 9장)

## 2) 앱스토어 시장 측면

현재는 앱스토어에 제출할 앱 자체가 없다. 웹사이트를 홈 화면에 추가하는 형태이며, iPhone용 전환은 미착수다. (`package.json`, `docs/todolist.md`, `README.md`) 웹사이트를 그대로 감싼 앱으로 제출하면 독자적인 앱 가치 부족으로 거절될 위험이 있다. 사진·위치·주문내역을 외부 회사와 공유하지만, 저장소에는 개인정보 안내·동의·삭제 화면이 없다. Apple은 앱 안의 개인정보 안내와 외부 AI 공유 전 동의를 요구한다. (`src/app/hooks/useWeather.ts`, `src/app/api/analyze/route.ts`, `src/app/api/parse-orders/route.ts`; [Apple 심사 규칙](https://developer.apple.com/app-store/review/guidelines/))

첫 실행은 스타일 질문 3단계 뒤 빈 옷장으로 간다. (`src/app/useAppState.ts`, `src/components/StyleProfileModal.tsx`) 주문내역 가져오기는 여러 벌을 한 번에 넣지만, 사용자가 캡처를 모으고 각 상품을 검수하며 종류와 계절을 확인해야 한다. 오프라인 구매·선물·오래된 옷은 해결하지 못한다. (`src/components/OrderImportModal.tsx`) 더 치명적인 점은 첫 OOTD가 새 옷을 만들지 못해, 빈 옷장에서는 분석 후 저장도 할 수 없다는 것이다. (`src/app/hooks/useOotd.ts`, `src/components/tabs/OotdTab.tsx`) 잡을 만한 후보는 "내 옷장 기준 충동구매 방지"뿐이지만, 옷장 완성 전에는 작동하지 않고 경쟁사도 유사 기능을 제공한다. 현재 상태에는 신규 사용자를 즉시 붙잡을 훅이 없다.

## 3) 코드·디자인 품질

파일 분리는 되어 있지만 화면들이 앱 전체 정보를 통째로 받아 서로 강하게 얽혀 있다. 자동 검사는 없고, 사용되지 않는 예전 옷 70벌·조합과 저장 기능 파일이 남아 있다. (`src/app/useAppState.ts`, `src/components/tabs/*`, `package.json`, `src/data/closet.ts`, `src/data/useLocalStorage.ts`) 데이터 9종을 읽을 때 실패 여부를 무시해 장애가 나도 빈 옷장처럼 보이며, 추가·수정·삭제도 여러 곳에서 실패를 확인하지 않는다. (`src/app/hooks/useClosetData.ts`, `useItems.ts`, `useWishlist.ts`, `useOotd.ts`)

AI 답변은 글자를 조금 지운 뒤 곧바로 `JSON.parse`로 읽는다. 형식이 조금만 어긋나도 살/말은 오류 문구, OOTD는 실패 설명, 비교는 재시도 화면이 나오지만 코디 생성은 조용히 사라진다. (`src/app/hooks/useBuyOrNot.ts`, `useOotd.ts`, `useItems.ts`) 화면에는 직접 적은 꾸밈값이 약 500곳 있어 색·간격 변경과 일관성 유지가 어렵다. (`src/components`, `src/app/page.tsx`, `prd.md` 8장)

가장 위험한 파일은 ① `src/app/api/backup/cron/route.ts`: 옷장·기록·알림 정보를 공개 주소의 백업 파일로 저장 ② `src/app/api/db/route.ts`: 허용 표 목록은 있으나 사용자 구분 없이 모든 행을 읽고 바꿀 수 있음 ③ `src/middleware.ts`: PIN이 없으면 전체가 공개되고 하나의 PIN을 모두 공유함이다. AI 요청과 PIN 입력에는 호출 횟수 제한도 없다. (`src/app/api/analyze*/route.ts`, `compare/route.ts`, `auth/route.ts`)

## 지금 당장 해야 할 3가지

1. **OOTD에서 새 옷을 실제로 등록하게 만들기** — 현재 사업 설명과 제품이 정면으로 어긋나는 가장 큰 결함이다. (`README.md`, `src/app/hooks/useOotd.ts`)
2. **개인별 로그인·데이터 분리와 비용 제한 적용** — 지금 공개하면 사진·옷장 유출과 무제한 AI 비용 발생을 막을 수 없다. (`src/middleware.ts`, `src/app/api/db/route.ts`, `src/app/api/analyze/route.ts`)
3. **유료화 전에 20~30명으로 재사용 여부 검증** — OOTD 누적과 살/말 때문에 실제로 매주 돌아오는 사람이 확인되지 않으면 앱 전환과 결제 개발은 낭비다. (`docs/todolist.md`, `prd.md`)

**총평: 이 프로젝트를 지금 형태 그대로 계속할 가치는 없다. OOTD 자동 축적이라는 핵심 약속을 실제로 구현하고 반복 사용을 검증할 때만, 좁은 개인용 실험으로 계속할 가치가 있다.**
