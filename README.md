# 내옷 myot — My Only Trend

> AI 기반 개인 스타일 옷장 관리 플랫폼 "유행은 따르지 않는다. 나만의 트렌드를 입는다."

옷은 많은데 입을 게 없다면, 옷이 문제가 아니라 **조합**이 문제다.

myot은 **자기만의 스타일 규칙**이 있는 사람을 위한 옷장 앱이다. 범용 추천이 아니라 사용자 개인의 옷장 데이터와 스타일 원칙을 기준으로 판단한다. 매일 입은 옷을 찍으면 옷장이 저절로 채워지고, 그 데이터로 "오늘 뭐 입지"와 "이거 살까 말까"까지 답한다.

**화면 7개**: 📸 OOTD(착장 기록) · ◫ 옷장 · ◈ 코디 · ☀ 뭐?(날씨 기반 추천) · 🤔 살/말(구매 판단) · ★ 찜 · ↗ 비움

기능 상세와 만드는 이유는 [`prd.md`](prd.md).

## 문서

| 무엇을 찾는가 | 어디 |
| --- | --- |
| 작업 규칙 (에이전트가 자동으로 읽음) | [`AGENTS.md`](AGENTS.md) = [`CLAUDE.md`](CLAUDE.md) |
| 기능 명세·설계·기술 스택 | [`prd.md`](prd.md) |
| 다음에 할 일 | [`docs/todolist.md`](docs/todolist.md) |
| 끝난 일 기록 | [`docs/worklog.md`](docs/worklog.md) |
| 기능별 설계 문서 | `docs/superpowers/specs/` |
| 외부 AI 평가 기록 | `docs/reviews/` |

옷장 현황(몇 벌, 무슨 옷)은 문서에 적지 않는다. `npm run closet`으로 확인.

## 개발

```bash
npm install
npm run dev
```

환경변수 (`.env.local`):

```bash
ANTHROPIC_API_KEY=     # AI 분석
DATABASE_URL=          # Neon PostgreSQL 연결 문자열
BLOB_READ_WRITE_TOKEN= # Vercel Blob (이미지 업로드 — 공개 저장소)
BLOB_BACKUP_RW_TOKEN=  # 백업 전용 비공개 Blob 저장소 (사진과 분리. 백업엔 옷·기록이 통째로 들어간다)
APP_PIN=               # 앱 잠금 PIN (미설정 시 잠금 해제)
VAPID_PUBLIC_KEY=      # 웹 푸시 (npx web-push generate-vapid-keys)
VAPID_PRIVATE_KEY=
NEXT_PUBLIC_VAPID_PUBLIC_KEY=  # VAPID_PUBLIC_KEY와 동일 값
CRON_SECRET=           # cron 라우트 보호용 랜덤 문자열
```

기타 명령:

```bash
npm run closet          # 옷장 현황 (카테고리별 개수, 조합·기록 수)
npm run closet -- --all # 옷 전체 목록
npm run build           # 배포 전 확인
```

## 배포

GitHub `main`에 push하면 Vercel이 자동 배포. 다른 브랜치나 PR은 Preview 배포.
