// 실제 DB의 옷장 현황을 뽑아 출력한다.
// prd.md에 옷 목록을 손으로 적어두면 옷을 사고 팔 때마다 어긋나므로,
// 문서에는 요약만 남기고 상세 목록은 이 명령으로 확인한다.
//
//   npm run closet          카테고리별 요약
//   npm run closet -- --all 아이템 전체 목록까지
//
// 읽기 전용(select)만 수행한다.

import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";

// .env.local에서 DATABASE_URL 읽기 (Next.js 없이 단독 실행하므로 직접 파싱)
if (!process.env.DATABASE_URL) {
  try {
    for (const line of readFileSync(".env.local", "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/);
      if (m) process.env[m[1]] ??= m[2].trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    // .env.local이 없으면 환경변수에 이미 있다고 보고 진행
  }
}

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL이 없습니다. .env.local을 확인하세요.");
  process.exit(1);
}

const SEASON_LABEL = { spring: "봄", summer: "여름", fall: "가을", winter: "겨울" };

const sql = neon(process.env.DATABASE_URL);
const showAll = process.argv.includes("--all");

const [items, customCats, combos, ootd, wishes, letgo] = await Promise.all([
  sql`select id, cat, name, brand, color, season, image_url, price from clothing_items order by cat, id`,
  sql`select key, label from custom_categories`,
  sql`select season from combos`,
  sql`select count(*)::int n from ootd_logs`,
  sql`select count(*)::int n from wish_items`,
  sql`select count(*)::int n from letgo_items`,
]);

// 카테고리 한글 이름: 기본 목록 + DB의 커스텀 카테고리
const CATEGORIES = {
  bottoms: "하의", shirts: "긴팔 셔츠", knits: "니트/가디건", hoodies: "후디",
  longTees: "긴팔 티셔츠", shortTees: "반팔 라운드티", poloTees: "반팔 카라티",
  outerWinter: "아우터 · 겨울", outerSpringFall: "아우터 · 봄가을", outerSummer: "아우터 · 여름",
  dresses: "원피스/드레스", skirts: "스커트", blouses: "블라우스", bags: "가방",
  shoes: "신발", hats: "모자/캡", jewelry: "주얼리", watches: "시계",
  scarves: "머플러/스카프/타이", accessories: "소품",
};
for (const c of customCats) CATEGORIES[c.key] = `${c.label} (직접 만든 분류)`;
const catName = (k) => CATEGORIES[k] ?? k;

const byCat = new Map();
for (const i of items) {
  if (!byCat.has(i.cat)) byCat.set(i.cat, []);
  byCat.get(i.cat).push(i);
}

const withPhoto = items.filter(i => i.image_url).length;
const withPrice = items.filter(i => i.price != null).length;

console.log(`옷장 총 ${items.length}벌 — 사진 있음 ${withPhoto}벌, 구매가 입력 ${withPrice}벌`);
console.log(`코디 조합 ${combos.length}개 · OOTD 기록 ${ootd[0].n}개 · 찜 ${wishes[0].n}개 · 비움 ${letgo[0].n}개`);
console.log();

console.log("[카테고리별]");
for (const [cat, list] of [...byCat.entries()].sort((a, b) => b[1].length - a[1].length)) {
  console.log(`  ${catName(cat).padEnd(22)} ${String(list.length).padStart(3)}벌`);
}

const comboBySeason = {};
for (const c of combos) for (const s of c.season ?? []) comboBySeason[s] = (comboBySeason[s] ?? 0) + 1;
console.log();
console.log("[조합 시즌별]");
for (const [s, label] of Object.entries(SEASON_LABEL)) {
  console.log(`  ${label.padEnd(6)} ${String(comboBySeason[s] ?? 0).padStart(3)}개`);
}

if (showAll) {
  console.log();
  console.log("[전체 목록]");
  for (const [cat, list] of byCat) {
    console.log(`\n## ${catName(cat)} (${list.length})`);
    for (const i of list) {
      const seasons = (i.season ?? []).map(s => SEASON_LABEL[s] ?? s).join("/");
      const parts = [i.color, i.brand, seasons].filter(Boolean).join(" · ");
      console.log(`  ${i.id.padEnd(18)} ${i.name}${parts ? `  (${parts})` : ""}`);
    }
  }
}
