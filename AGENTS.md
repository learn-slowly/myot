# AGENTS.md

> CLAUDE.md와 같은 내용. 둘 중 하나 고치면 나머지도 같이 고칠 것.
> 이 파일은 **규칙**만 담는다. 현재 상태·진행 상황·완료 목록을 여기 쓰지 말 것 (아래 문서 지도 참조).

## 문서 지도

| 무엇 | 어디 | 성격 |
| --- | --- | --- |
| 작업 규칙 | `AGENTS.md` = `CLAUDE.md` (이 파일) | 거의 안 바뀜 |
| 기능 명세·설계·기술 스택·디자인 값 | `prd.md` | 천천히 바뀜 |
| 다음에 할 일 | `docs/todolist.md` | 세션마다 바뀜. 끝나면 **지우고** worklog로 옮김 |
| 끝난 일 | `docs/worklog.md` | 쌓이기만 함. 위를 고치지 않고 아래에 붙임 |
| 기능별 설계 | `docs/superpowers/specs/`, `plans/` | 착수 시점 기록 |
| 소개·개발 세팅 | `README.md` | |

- 새 기능 구현 전에 `prd.md`를 먼저 읽을 것
- 같은 사실을 두 문서에 쓰지 말 것. 한 곳에 쓰고 나머지는 가리킬 것
- **옷 목록·개수를 문서에 적지 말 것.** 현황은 `npm run closet` (전체 목록은 `npm run closet -- --all`)

## 언어

- 코드 주석, 커밋 메시지, 응답 모두 한국어

## 핵심 규칙

- **시즌별 소재 완전 분리 원칙 절대 위반 금지** (`prd.md` 5.2)
- API 키는 반드시 API Route 경유. 클라이언트에 노출 금지
- 데이터는 DB에 저장. localStorage는 날씨 좌표 캐시 용도만 허용
- `src/lib/db.ts`의 `supabase` export는 **이름만 남은 것**. 실제로는 `/api/db`로 SQL을 보내는 얇은 쿼리 빌더이며 Supabase 라이브러리가 아니다
- `/api/db`는 테이블 화이트리스트 방식. 새 테이블을 쓰려면 `src/app/api/db/route.ts`의 `TABLES`에 먼저 추가
- 색·서체 값은 `prd.md` 8장이 원본. 코드에서 바꿨으면 거기도 같이 고칠 것
- **AI 추천 결과를 DB에 쌓지 말 것.** 미리 만들어 저장한 추천은 낡는다 — 실제로 191개를 쌓았다가 0개만 쓰였다 (`prd.md` 5.3). 추천은 물어보는 순간 만든다
- **AI 판단 기준을 코드에 고정하지 말 것.** 스타일 축·퍼스널컬러·개인 원칙은 사용자가 정한 값(`user_profile`)에서 `buildStyleContext()`로 만든다. 프로필이 비어 있으면 기준 없이 옷장 데이터만으로 판단한다

## 코드 구조

- `src/app/page.tsx`: 헤더 + 탭 네비 + 모달만 있는 껍데기. **여기에 기능 코드를 넣지 말 것**
- `src/app/useAppState.ts`: 조립 지점. 화면 상태와 기능 간 연결만. **여기에 기능 로직을 넣지 말 것**
- `src/app/hooks/`: 기능별 알맹이 — `useClosetData`(DB 조회·파생값) / `useWeather` / `useItems` / `useOotd` / `useOutfit`(오늘의 한 벌 추천) / `useWishlist` / `useBuyOrNot`
  - 새 기능은 `hooks/`에 새 파일을 만들고 `useAppState`에서 합칠 것
  - 훅끼리 직접 부르지 말고 `useAppState`에서 콜백으로 이을 것 (예: 찜 → 옷장, 찜 → 살/말)
- `src/components/tabs/`: 탭별 화면 껍데기. `App` 타입 하나를 통째로 받는 구조
- `src/components/closet/`: 옷장 탭의 알맹이 — 통계 카드들(`ClosetStats`가 조립)과 옷 목록(`ClosetItemList`)
  - 탭 파일이 두꺼워지면 같은 방식으로 `components/<탭이름>/`에 알맹이를 빼고 탭은 껍데기로 남길 것
  - 조립 성격(`ClosetStats`, `ClosetItemList`)은 `app`을 통째로 받고, 표시만 하는 조각은 필요한 값만 받는다
- 스타일은 인라인 style 객체 사용 중 (Tailwind 클래스 거의 안 씀). 기존 방식을 따를 것

## 이 프로젝트만의 주의

- 웹 전용 API 의존을 최소화할 것 — 나중에 Expo(React Native) 네이티브 앱으로 옮길 계획
- 세션 종료 시 데일리 로그 기록은 전역 지침을 따른다 (이 프로젝트에 예외 없음)
