# CLAUDE.md

> AGENTS.md와 같은 내용. 둘 중 하나 고치면 나머지도 같이 고칠 것.

## 언어

- 코드 주석, 커밋 메시지, 응답 모두 한국어

## 프로젝트

- myot (My Only Trend): AI 기반 스타일 규칙 옷장 관리 앱
- Next.js 15 + TypeScript + Tailwind CSS v4
- DB: Neon PostgreSQL — `/api/db` 라우트 경유 (2026-07-06 Supabase에서 이전)
- 이미지: Vercel Blob — `/api/upload`에서 sharp로 600px webp 리사이즈 후 업로드 (Cloudinary 폐기)
- AI: Anthropic Claude Sonnet (API Route 경유)
- 로그인: PIN 1개로 앱 전체 잠금 (`src/middleware.ts`, 환경변수 `APP_PIN`). 다중 사용자 계정은 미구현
- 배포: Vercel (myot-five.vercel.app)

## 핵심 규칙

- prd.md가 기능 명세서. 새 기능 구현 전에 반드시 참조
- `src/lib/db.ts`의 `supabase` export는 이름만 남은 것. 실제로는 `/api/db`로 SQL을 보내는 얇은 쿼리 빌더. Supabase 라이브러리 아님
- `/api/db`는 테이블 화이트리스트 방식. 새 테이블 쓰려면 `src/app/api/db/route.ts`의 `TABLES`에 먼저 추가
- 시즌별 소재 완전 분리 원칙 절대 위반 금지
- API 키는 반드시 API Route 경유 (클라이언트 노출 금지)
- 데이터는 DB에 저장. localStorage는 날씨 좌표 캐시 용도만 허용
- 옷 목록을 문서에 적지 말 것. 현황은 `npm run closet` (전체 목록은 `npm run closet -- --all`)

## 코드 구조 (2026-08 리팩터링 완료)

- `src/app/page.tsx` (111줄): 헤더 + 탭 네비 + 모달만 있는 껍데기. 여기에 기능 코드 넣지 말 것
- `src/app/useAppState.ts` (95줄): 조립 지점. 화면 상태와 기능 간 연결만. **여기에 기능 로직을 붙이지 말 것**
- `src/app/hooks/`: 기능별 알맹이 — useClosetData(DB 조회·파생값) / useWeather / useItems / useOotd / useWishlist / useBuyOrNot
  - 새 기능은 `hooks/`에 새 파일을 만들고 useAppState에서 합칠 것
  - 훅 사이를 직접 부르지 말고 useAppState에서 콜백으로 이을 것 (예: 찜 → 옷장, 찜 → 살/말)
- `src/components/tabs/`: 탭별 화면 (Ootd/Closet/Combo/Mood/BuyOrNot/Wishlist/Letgo). `App` 타입 하나를 통째로 받는 구조
- 스타일은 인라인 style 객체 사용 중 (Tailwind 클래스 거의 안 씀). 기존 방식 따를 것

## 로드맵

- 현재: PWA (웹)
- 향후: Expo (React Native) 네이티브 앱 전환 예정
- 웹 전용 API 의존 최소화할 것

## 세션 종료 기록 (옵시디언 데일리 로그)

작업 세션을 마무리할 때, 오늘 한 일을 옵시디언 데일리 노트에 기록할 것.

- 파일: `/Users/ahbaik/coding/notebox/Calendar/YYYY/YYYY-MM-DD.md` — **연도 폴더 안에 있음** (예: `Calendar/2026/2026-08-05.md`). 오늘 날짜, KST 기준
- 위치: `## ✅ 오늘 한 일 #daily_donelist` 섹션 안. `**개발**` 소제목이 있으면 그 아래에 줄 추가, 없으면 섹션 끝(다음 `##` 헤딩 직전)에 `**개발**` 소제목을 만들고 그 아래에 추가
- 형식: `- [myot] 한 일 요약 한 줄 (다음: 다음 액션 한 줄)`
- 규칙: 기존 내용은 절대 수정·삭제하지 말고 줄 추가만 할 것. 오늘 날짜 파일이 없으면 새로 만들지 말고 기록을 건너뛸 것
