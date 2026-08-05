# 작업 기록 (worklog)

끝난 일을 쌓아두는 곳. **위를 고치지 않고 아래에 붙인다.** 커져도 무방.

- 아직 안 끝난 일 → `docs/todolist.md`
- 규칙 → `AGENTS.md` / 요구사항 → `prd.md`

---

## 2026-03 · 초기 구축

`prd.md`의 "완료된 TODO" 목록에서 옮김. 당시 표기를 그대로 두되, **지금은 폐기된 기술**은 괄호로 표시.

- GitHub 레포 `myot` 생성 및 Vercel 배포
- OOTD AI 분석을 API Route로 이동 (API 키 보호)
- Supabase 연결 — clothing_items, combos, ootd_logs, wish_items, wish_statuses (→ 2026-07-06 Neon으로 이전)
- Cloudinary 이미지 업로드 연동 (→ 2026-07-06 Vercel Blob으로 교체)
- 옷장 아이템 CRUD (추가/편집/삭제)
- 새 아이템 추가 시 AI 코디 조합 자동 생성
- 코디 탭: 하의/상의/아우터 자유 선택 방식으로 전환
- 오늘 뭐 입지: Open-Meteo 날씨 연동
- 살/말: AI 구매 판단 기능
- 찜: 커스텀 상태 + 이미지 + 구매 링크
- PWA 아이콘 생성 (my옷 로고 + favicon)
- 옷장 통계 (시즌/연간 신규, 카테고리별, 입수경로, 착용빈도)
- AI 스타일 분석 (태그 분포 + AI 종합 진단)
- OOTD 메모 기능 (신규 + 기존 기록 편집)
- OOTD 날짜 지정 (과거 착장 기록)
- 아이템 관리 필드 추가 (구매일, 세탁일, 입수경로, 사이즈)
- 커스텀 카테고리 추가
- 카테고리 확장 (원피스/드레스, 스커트, 블라우스, 가방, 모자, 주얼리, 시계, 머플러/스카프/타이)
- 옷장 입고순 보기
- 비움 탭 (나눔/정리 리스트 + 진행상황 관리 + 비울 옷 추천)
- 모든 데이터를 DB에 저장 (localStorage 제거 — 날씨 좌표 캐시만 남김)
- AI 코디 조합 생성 수정 (max_tokens 300→2048)
- 컴포넌트 분리 리팩터링 (page.tsx 1,788줄 → 셸 + useAppState 훅 + 탭별 컴포넌트)
- 원탭 기록 — 사진 없이 직접 기록 + 최근 조합 다시 입기 (기록 마찰 축소)
- 착용당 비용(cost-per-wear) — 아이템 구매가 입력 + 옷장 통계 섹션

## 2026-07-06 · 인프라 교체 (커밋 24건)

- **DB를 Supabase에서 Neon PostgreSQL로 이전** (비용 절감). `/api/db` 라우트 + `src/lib/db.ts` 쿼리 빌더 구조로 전환. 설계: `docs/superpowers/specs/2026-07-06-neon-migration-design.md`
- **이미지 저장소를 Cloudinary에서 Vercel Blob으로 교체** (Cloudinary 계정 삭제 — 기존 이미지 유실, URL은 DB에서 정리). 서버에서 sharp로 600px webp 리사이즈
- 저녁 푸시 리마인더 — 오늘 기록 없으면 21시(KST) 웹 푸시 (Vercel cron + web-push)
- 상품 링크 붙여넣기 → 찜에 자동 담기 (OG/JSON-LD 파싱)
- 살/말 판단이 링크로 담은 찜(외부 URL 사진)에서도 동작하도록 수정
- 새 배포 감지 → "새로고침" 배너 (앱을 계속 켜둬도 최신 코드로)
- PIN 잠금 도입 (`src/middleware.ts`, 환경변수 `APP_PIN`)
- DB 백업 cron

## 2026-07-07 · 찜 가성비 비교 (커밋 15건)

- **찜 여러 개(최대 5개)를 한 번에 비교해 살/고민/말 판정 + 하나만 산다면 추천**. `/api/compare` + `CompareModal`
- 살/말 옷장 요약·스타일 기준을 `src/lib/prompts.ts` 공통 상수로 추출
- 주문내역 스크린샷 → AI 파싱 → 찜 일괄 등록 (`OrderImportModal`, `/api/parse-orders`)
- 주문내역 import 검수 화면에서 상품 사진 자동 추출·직접 지정
- 판단 루프 — 시즌 활용률 카드 + "요즘 뜸했던 옷" 넛지
- 설계 문서: `docs/superpowers/specs/2026-07-07-*.md`

## 2026-07-09

- 찜/주문내역 → 옷장으로 옮길 때 카테고리 오분류 수정 (메모 추측 대신 사용자가 고른 값 사용)

## 2026-08-05 · 문서·구조 정리

- 프로젝트 안내문(AGENTS/CLAUDE)이 실제 코드와 어긋난 것 5가지 수정 — DB(Supabase→Neon), 이미지(Cloudinary→Vercel Blob), AI 이름 오기("Codex Sonnet"→Claude Sonnet), page.tsx 줄 수, 데일리 로그 경로(연도 폴더)
- **옷 목록을 문서에서 제거**. prd.md에 손으로 적힌 49벌이 실제 103벌과 어긋나 있었음 → `npm run closet` 조회 명령(`scripts/closet-report.mjs`)으로 대체
- **useAppState.ts 707줄 → 95줄 + 기능별 훅 6개**로 분리 (`src/app/hooks/`). 동작 변경 없음, 반환 이름 유지로 탭 컴포넌트 무수정. tsc·build 통과, 브라우저로 7개 탭 + 찜→살/말 이동 확인 (콘솔 오류 0)
- 문서를 바뀌는 속도별로 재편 — 규칙(AGENTS/CLAUDE) / 요구사항(prd.md) / 할 일(docs/todolist.md) / 기록(이 파일)

## 2026-08-05 · 옷장 탭 분리 + 버그 수정

- **조합 생성 로딩이 안 풀리던 것 수정** — `generateCombosForItem`이 try 안에서 바로 return하는 경로가 2곳 있어 "AI가 코디 만드는 중" 표시가 영원히 남을 수 있었다. `finally`로 옮김 (`src/app/hooks/useItems.ts`)
- **ClosetTab.tsx 349줄 → 60줄**. 통계와 목록을 `src/components/closet/`로 분리
  - `statStyles.ts`(공유 스타일) / `SeasonUsageCard`(시즌 활용률) / `WearStats`(착용 통계 3종) / `StyleAnalysis`(태그 분포 + AI 진단) / `ClosetStats`(조립) / `ClosetItemList`(종류별·입고순 목록, 접이식 카드 공통화)
  - 검증: tsc·build 통과. **실서비스(분리 전 코드)와 로컬(분리 후) 화면 값을 직접 대조** — 시즌 활용률 50%(22/44), 아직 안 입은 옷 49, 전체 103, 자주 입는 옷 TOP5 회차, 목록 그룹 16개가 전부 일치. 콘솔 오류 0
- **"뜸했던 옷 → 그 옷 코디" 설계 반영 확인** — 설계 문서 항목이 MoodTab.tsx에 전부 구현돼 있음을 대조 확인하고 설계 문서 상태를 "구현 완료"로 갱신
- **"다른 조합 보기" 버튼이 같은 조합만 보여주던 것 수정** — 조합이 94개인데 4번 눌러도 같은 3개가 나오는 것을 실서비스에서 재현 확인. 앞 3개를 다시 자르던 것을 3개씩 다음 묶음으로 넘기게 바꾸고 "(3/32)" 쪽 표시를 추가. 기분·시즌을 바꾸면 첫 묶음으로 돌아간다 (`MoodTab.tsx`)
  - 검증: 눌러서 1/32 → 2/32 → 3/32 → 4/32로 조합이 실제로 바뀌는 것, 기분 변경 시 1/11로 리셋되는 것 확인. 콘솔 오류 0
