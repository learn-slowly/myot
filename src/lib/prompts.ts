import { CATEGORIES, SEASONS, type ClothingItem } from "@/data/closet";
import type { UserProfile } from "@/types";

// 스타일 축 후보. 옷 아이템에 붙이는 태그와 같은 어휘를 써서
// "내가 선언한 스타일"과 "실제 옷장 태그 분포"를 AI가 이어서 볼 수 있게 한다.
export const STYLE_AXIS_OPTIONS = [
  "워크웨어", "아이비", "프레피", "클래식", "미니멀", "캐주얼", "데일리",
  "스트릿", "힙합", "아메카지", "고프코어", "아웃도어", "밀리터리", "스포츠", "공식",
];

export const PERSONAL_COLOR_OPTIONS = [
  "웜톤 봄", "웜톤 가을", "쿨톤 여름", "쿨톤 겨울",
];

// 퍼스널컬러별로 AI에게 줄 색 힌트 (사용자가 색 이름만 골라도 판단 근거가 생기게)
const COLOR_HINT: Record<string, string> = {
  "웜톤 봄": "밝고 따뜻한 색(코랄, 라이트 카멜, 아이보리, 연둣빛)",
  "웜톤 가을": "어스톤 컬러(브라운, 카키, 샌드베이지, 머스터드)",
  "쿨톤 여름": "부드럽고 차가운 색(라벤더, 파우더 블루, 소프트 그레이)",
  "쿨톤 겨울": "선명하고 차가운 색(퓨어 화이트, 블랙, 로열 블루, 버건디)",
};

// 살/말 단건 판단과 여러 개 비교가 같은 스타일 기준을 공유한다.
// 프로필이 없거나 비어 있으면 스타일 기준 없이 옷장 데이터만으로 판단하게 둔다
// (엉뚱한 남의 기준을 들이대는 것보다 낫다).
export function buildStyleContext(profile: UserProfile | null): string {
  if (!profile) return "";
  const lines: string[] = [];
  if (profile.styleAxes.length) lines.push(`스타일 축: ${profile.styleAxes.join(", ")}`);
  if (profile.personalColor) {
    const hint = COLOR_HINT[profile.personalColor];
    lines.push(`퍼스널컬러: ${profile.personalColor}${hint ? ` — ${hint}` : ""}`);
  }
  if (profile.principles.length) lines.push(`개인 원칙: ${profile.principles.join(", ")}`);
  return lines.join("\n");
}

// 옷장 태그 분포를 "워크웨어 32%, 캐주얼 20%" 식으로 요약한다.
// 선언한 스타일과 실제로 가진 옷이 어긋날 때 AI가 그 간극을 보고 판단하게 하려는 것.
export function buildTagDistribution(items: { tags?: string[] }[]): string {
  const counts: Record<string, number> = {};
  items.forEach(i => i.tags?.forEach(t => { counts[t] = (counts[t] || 0) + 1; }));
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (!total) return "";
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([t, c]) => `${t} ${Math.round((c / total) * 100)}%`)
    .join(", ");
}

// 옷장 아이템을 프롬프트용 한 줄 요약 목록으로 만든다 (잡화 제외).
export function buildWardrobeSummary(items: ClothingItem[]): string {
  return items
    .filter(i => i.cat !== "accessories")
    .map(i =>
      `${i.name}${i.color ? ` (${i.color})` : ""}${i.brand ? ` [${i.brand}]` : ""} — ${CATEGORIES[i.cat]}${i.season ? ` [${i.season.map(s => SEASONS[s]).join("/")}]` : ""}`
    )
    .join("\n");
}

// ─── 오늘의 한 벌 ────────────────────────────────────────────────────
// 예전에는 옷을 새로 살 때마다 "상의 여러개 + 아우터 여러개" 묶음을 만들어 DB에 쌓아뒀다.
// 그 조합은 6개월간 191개가 쌓였는데 저장된 건 0개였다 — 고를 거리를 더 주는 꼴이라서다.
// 그래서 지금은 저장하지 않고, 물어본 그 순간의 날씨로 **한 벌만** 만든다.
export interface OutfitPick {
  bottom: string;
  top: string;
  outer: string | null;
  shoes: string;
  extra: string | null;
  reason: string;
}

export function buildOutfitPrompt({
  items, temp, weatherDesc, seasonLabel, moodLabel, profile, recentNames, excludeItems, focusItem, todayLabel,
}: {
  items: ClothingItem[];
  temp: number | null;
  weatherDesc: string | null;
  seasonLabel: string;
  moodLabel: string | null;
  profile: UserProfile | null;
  recentNames: string[];
  excludeItems: ClothingItem[];
  focusItem: ClothingItem | null;
  todayLabel: string;
}): string {
  const itemList = items.map(i =>
    `${i.id}: ${i.name}${i.color ? ` (${i.color})` : ""}${i.brand ? ` [${i.brand}]` : ""} — ${CATEGORIES[i.cat] || i.cat}${i.season?.length ? ` [${i.season.map(s => SEASONS[s] || s).join("/")}]` : ""}${i.tags?.length ? ` #${i.tags.join(" #")}` : ""}${i.image_url ? "" : " [사진없음]"}`
  ).join("\n");

  const styleContext = buildStyleContext(profile);

  return `오늘 뭘 입을지 딱 한 벌만 골라줘.

오늘: ${todayLabel}${temp !== null ? ` · 기온 ${temp}도` : ""}${weatherDesc ? ` · ${weatherDesc}` : ""} (${seasonLabel} 옷차림)
${moodLabel ? `오늘 기분: ${moodLabel}\n` : ""}${focusItem ? `꼭 넣을 옷: ${focusItem.id} (${focusItem.name}) — 요즘 안 입어서 살리고 싶은 옷이야\n` : ""}${recentNames.length ? `최근에 입은 옷 (되도록 피해): ${recentNames.join(", ")}\n` : ""}${excludeItems.length ? `\n방금 이걸 추천했어. **이번엔 이 옷들을 쓰지 말고 다른 걸로 골라**:\n${excludeItems.map(i => `- ${i.id} (${i.name})`).join("\n")}\n` : ""}${styleContext ? `\n내가 선언한 스타일 기준:\n${styleContext}\n` : ""}
옷장 전체:
${itemList}

규칙:
- 딱 한 벌만. 상의 1개, 하의 1개, 신발 1개는 반드시. 잡화(가방·모자·머플러 등)는 최대 1개
- 아우터는 오늘 기온으로 정해. 5도 미만이면 "아우터 · 겨울"에서 반드시 하나, 5~15도면 "아우터 · 봄가을", 15~22도면 필요할 때만 얇은 겉옷, 22도가 넘으면 아우터 없이 null
- 기온을 시즌 표기보다 먼저 봐. 다만 오늘 기온과 정반대 시즌 옷은 쓰지 마 (한겨울에 여름 옷, 한여름에 겨울 옷 금지)
- 위 목록에 있는 id만 써. 없는 옷을 지어내지 마
- 같은 조건이면 사진 있는 옷을 골라. [사진없음]은 대체재가 없을 때만
${excludeItems.length ? `- 위 "쓰지 마" 목록의 옷은 하나도 넣지 마. 상의·하의·신발 전부 다른 걸로 바꿔. 단 기온 규칙은 그대로 지켜 — 제외됐다고 기온에 안 맞는 아우터를 고르지 말고 같은 기온대의 다른 옷을 찾아\n` : ""}${styleContext ? `- 내 스타일 축·퍼스널컬러에 맞게 고르고, 개인 원칙에 어긋나면 빼\n` : ""}- reason은 40자 안쪽 한 문장. **옷 이름을 다시 나열하지 말고**, 오늘 날씨·기분에 왜 이 조합인지만 말해

JSON만 반환 (설명 없이):
{"bottom":"id","top":"id","outer":"id 또는 null","shoes":"id","extra":"id 또는 null","reason":"한 문장"}`;
}
