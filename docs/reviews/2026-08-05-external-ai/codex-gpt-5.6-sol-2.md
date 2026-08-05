### 1) 사업 측면

월 2,000원은 현재 구조로는 지속하기 어렵다. 옷 103벌의 이름·색·브랜드·계절을 AI 요청마다 전부 보내므로, 옷장 관련 요청 한 번의 글 입력량은 약 5천~9천 단위로 추정된다. 사진 분석에는 고해상도 이미지와 AI의 추가 사고 과정까지 붙는다. 하루 OOTD 1회, 월 살/말 4회, 비교·주문 분석 2회, 환율 1달러=1,400원으로 잡으면 1인당 월 AI 원가는 약 1,200~3,000원이다(추정). 2026년 9월 가격 인상 뒤에는 약 1,800~4,500원이다. 결제 수수료와 사진 보관비도 빠지지 않은 금액이다. 사용 횟수 제한도 없어 헤비 유저 한 명이 적자를 키울 수 있다. (`src/app/hooks/useOotd.ts`, `useItems.ts`, `useBuyOrNot.ts`, `src/app/api/analyze/route.ts`, `docs/worklog.md`; [Anthropic 가격](https://platform.claude.com/docs/en/about-claude/models/whats-new-sonnet-5))

돈을 낼 후보는 옷이 많고 충동구매를 줄이고 싶은 소수다. 그러나 무신사는 발견·구매, 에이클로젯은 옷장 관리, 사진첩은 기록을 이미 해결한다. myot의 남는 이유는 “내 옷장으로 구매를 말려주는 기능”뿐인데, 충분한 데이터를 넣기 전에는 작동 가치가 없다. 개인화도 사용자가 적은 취향 문장을 범용 AI에 전달하는 수준이며 학습 효과는 없다. 치명적 위험은 ① 원가보다 낮은 요금, ② 초기 입력 부담 때문에 가치 도달 전 이탈, ③ 경쟁사가 구매 판단 기능을 추가하면 방어할 기술·자료가 없다는 점이다. (`prd.md`, `docs/todolist.md`, `src/lib/prompts.ts`)

### 2) 앱스토어 시장 측면

지금은 앱스토어에 제출할 앱 자체가 없다. 홈 화면에 추가하는 웹앱뿐이고 네이티브 전환은 할 일로 남아 있다. 웹사이트를 감싼 형태로 제출하면 “재포장한 웹사이트 이상이어야 한다”는 심사 기준에 걸릴 위험이 크다. 공용 PIN만 있고 회원가입·개인별 데이터·탈퇴·결제·개인정보 처리 안내도 없다. 유료 기능은 애플 결제 연결도 필요하다. (`package.json`, `prd.md`, `docs/todolist.md`, `src/middleware.ts`; [Apple 심사 지침](https://developer.apple.com/app-store/review/guidelines/))

첫 실행은 명세와 다르다. 명세는 첫 OOTD 사진으로 새 옷이 등록된다고 하지만, 실제 AI는 기존 옷장에서만 찾고 없는 옷은 무시한다. 빈 옷장에서는 결과가 0개라 저장 버튼도 눌리지 않는다. 시작 화면도 OOTD가 아니라 빈 옷장과 3단계 취향 설정이다. (`prd.md`, `src/app/useAppState.ts`, `src/app/hooks/useOotd.ts`, `src/components/tabs/OotdTab.tsx`) 주문내역 가져오기는 최근 온라인 구매를 여러 개 넣는 데만 유효하다. 사용자가 쇼핑몰마다 화면을 캡처하고, 결과를 검토하고, 모든 옷의 계절을 직접 골라야 한다. 오래된 옷·선물·오프라인 구매는 해결하지 못하므로 100벌 부담을 줄일 뿐 제거하지 않는다. (`src/components/OrderImportModal.tsx`) “구매를 막아주는 개인 옷장”이 잠재적 훅이지만, 빈 옷장에서는 쓸 수 없으므로 현재 첫날 유저를 잡는 훅은 없다.

### 3) 코드·디자인 품질

가장 큰 문제는 실패를 성공처럼 처리하는 곳이 많다는 것이다. 옷 저장·삭제, 찜 저장, 착장 저장 등이 결과를 확인하지 않고 창을 닫거나 화면을 초기화한다. 특히 착장 저장은 저장 실패가 오류로 이어지지 않아 기록이 사라져도 사용자는 성공으로 안다. (`src/lib/db.ts`, `src/app/hooks/useItems.ts`, `useOotd.ts`, `useWishlist.ts`) AI 답변은 코드 표시만 걷어낸 뒤 곧바로 정해진 형식으로 읽는다. 문장 하나가 덧붙거나 항목이 빠지면 깨진다. 살/말과 OOTD는 내부 오류 문구를 사용자에게 노출하고, 조합 생성은 화면에 실패 이유조차 없다. (`src/app/hooks/useBuyOrNot.ts`, `useOotd.ts`, `useItems.ts`, `src/components/closet/StyleAnalysis.tsx`)

보안은 출시 불가 수준이다. PIN을 설정하지 않으면 전체가 공개되고, 설정해도 모두가 같은 PIN·같은 옷장을 쓴다. 로그인 시도 제한도 없다. (`src/middleware.ts`, `src/app/api/auth/route.ts`) 테이블 목록 제한은 있지만 사용자별 분리가 없어 승인된 한 사람이 모든 자료를 읽고 고칠 수 있다. (`src/app/api/db/route.ts`) AI 호출 제한도 전혀 없으며, 외부 이미지 주소를 서버가 직접 여는 기능은 허용 주소 검사가 없다. (`src/app/api/analyze/route.ts`, `compare/route.ts`, `parse-link/route.ts`) 백업 파일은 옷장·착장·알림 주소를 포함하면서 공개 주소로 저장된다. (`src/app/api/backup/cron/route.ts`) 색·여백·버튼 모양을 화면마다 직접 적어 중복과 미세한 불일치가 누적된다. (`src/components/` 전체, `prd.md` 8장) 가장 위험한 파일 3개는 `/api/db/route.ts`(전체 자료 변경 통로), `/api/analyze/route.ts`(무제한 비용·외부 주소 접근), `/api/backup/cron/route.ts`(공개 백업)다. `src/data/closet.ts`의 옛 옷·코디·찜 자료는 현재 쓰이지 않는 죽은 코드다.

### 지금 당장 해야 할 3가지

1. **빈 옷장 온보딩을 실제로 완성한다.** 첫 OOTD에서 새 옷을 등록하지 못하면 사용자는 핵심 가치를 한 번도 경험하지 못하고 나간다. (`src/app/hooks/useOotd.ts`)
2. **개인별 로그인·자료 분리와 보안부터 만든다.** 지금 구조로 외부 사용자를 받으면 서로의 사진과 옷장 자료가 섞이고, 공개 백업까지 생긴다. (`src/middleware.ts`, `src/app/api/db/route.ts`, `src/app/api/backup/cron/route.ts`)
3. **유료 요금보다 먼저 사용량 제한과 원가 측정을 넣는다.** 월 2,000원은 현재 사용량이면 적자 가능성이 높으며, 실제 호출량 기록 없이는 가격을 정할 근거가 없다. (`docs/todolist.md`, `src/app/api/analyze/route.ts`, `compare/route.ts`)

**총평: 이 프로젝트를 계속할 가치는 조건부로 있다—“내 옷장으로 구매를 막는다”만 집중 검증할 가치는 있지만, 현재는 개인용 실험 도구이며 온보딩·보안·수익 구조를 다시 만들지 않으면 사업이나 앱스토어 제품으로서 가치는 없다.**
