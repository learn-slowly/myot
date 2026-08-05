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
