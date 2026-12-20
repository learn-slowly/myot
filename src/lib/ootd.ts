// OOTD 착장 분석의 프롬프트와 응답 해석. 화면·네트워크에 의존하지 않는 순수 함수만 둔다.
//
// 분석은 두 단계다.
//   1단계: 착장 사진 + 옷장 글자 목록 → 부위별 후보를 넉넉히 추린다
//   2단계: 착장 사진 + 후보들의 옷장 사진 → 나란히 보고 확정하거나 "애매함"으로 남긴다
// 글자 목록만으로 바로 확정하면 "검정 슬랙스"가 여러 벌일 때 구분할 근거가 없다.

import { CATEGORIES, SEASONS, type ClothingItem } from "@/data/closet";
import type { OotdUncertain, OotdUnknown } from "@/types";

export const MAX_CANDIDATES_PER_PART = 5;
// 2단계에 붙이는 옷장 사진 상한 (응답 시간·비용이 사진 수에 비례한다)
export const MAX_CANDIDATE_IMAGES = 24;

const CAT_KEYS = Object.keys(CATEGORIES).join(", ");

export interface OotdPart {
  part: string;       // "상의(안)", "하의" 등
  seen: string;       // 사진에서 실제로 보인 모습
  candidates: string[];
}

export interface OotdMatch {
  items: string[];
  uncertain: OotdUncertain[];
  unknowns: OotdUnknown[];
  description: string;
  feedback?: string;
}

// AI 답에서 JSON 부분만 꺼낸다. 앞뒤에 설명이나 ```json 표시가 붙어도 읽는다.
export function parseAiJson(data: unknown): Record<string, unknown> {
  const content = (data as { content?: { text?: string }[] })?.content;
  const text = Array.isArray(content) ? content.map(c => c.text || "").join("") : "";
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("AI 답을 읽지 못했어요. 다시 시도해주세요");
  let parsed: unknown;
  try { parsed = JSON.parse(text.slice(start, end + 1)); }
  catch { throw new Error("AI 답을 읽지 못했어요. 다시 시도해주세요"); }
  return parsed as Record<string, unknown>;
}

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const uniq = (v: string[]): string[] => Array.from(new Set(v));

export function normalizeUnknowns(raw: unknown): OotdUnknown[] {
  if (!Array.isArray(raw)) return [];
  const out: OotdUnknown[] = [];
  for (const u of raw) {
    if (typeof u === "string" && u.trim()) out.push({ name: u.trim() });
    else if (u && typeof u === "object") {
      const o = u as Record<string, unknown>;
      const name = str(o.name);
      if (name) out.push({ name, cat: str(o.cat) || undefined, color: str(o.color) || undefined });
    }
  }
  return out;
}

export function describeItem(i: ClothingItem, customCats: Record<string, string>): string {
  return `${i.name}${i.color ? ` (${i.color})` : ""}${i.brand ? ` [${i.brand}]` : ""} — ${CATEGORIES[i.cat] || customCats[i.cat] || i.cat}${i.season?.length ? ` [${i.season.map(s => SEASONS[s] || s).join("/")}]` : ""}${i.note ? ` / 메모: ${i.note}` : ""}`;
}

// ─── 1단계: 후보 추리기 ──────────────────────────────────────────────

export function buildCandidatePrompt(items: ClothingItem[], customCats: Record<string, string>): string {
  const list = items.map(i => `${i.id}: ${describeItem(i, customCats)}`).join("\n");
  return `착장 사진을 보고, 입고 있는 것마다 옷장 목록에서 후보를 추려줘.
지금은 확정하는 단계가 아니야. 다음 단계에서 후보들의 실제 옷장 사진과 나란히 비교할 거야.

옷장 목록 (id: 이름 (색상) [브랜드] — 카테고리 [시즌]):
${list || "(비어 있음)"}

방법:
1. 사진에 보이는 것을 하나씩 나눠. 하의, 상의, 아우터, 신발, 가방, 모자·안경·시계 같은 소품.
   겹쳐 입었으면 안에 입은 옷과 겉에 입은 옷을 따로 나눠 ("상의(안)", "상의(겉)").
2. seen에는 사진에서 실제로 보이는 것만 적어. 색, 무늬, 소재감, 핏, 그리고 얼마나 보이는지 (예: "목둘레만 조금 보이는 흰 옷").
3. 각각 옷장 목록에서 그럴듯한 후보를 ${MAX_CANDIDATES_PER_PART}개까지, 가능성 높은 순서로 골라.
   조명 때문에 색이 달라 보일 수 있으니 비슷한 색도 넣어. 목록의 이름이 틀렸거나 대충 적혔을 수도 있어.
4. 맞는 후보가 정말 없으면 candidates를 빈 목록으로 둬.

candidates에는 위 목록의 id만 써. JSON만 반환:
{"parts": [{"part": "상의(안)", "seen": "목둘레만 조금 보이는 흰 옷", "candidates": ["id1", "id2"]}]}`;
}

export function parseParts(raw: Record<string, unknown>, validIds: Set<string>): OotdPart[] {
  if (!Array.isArray(raw.parts)) return [];
  return raw.parts.flatMap((p): OotdPart[] => {
    if (!p || typeof p !== "object") return [];
    const o = p as Record<string, unknown>;
    const part = str(o.part);
    if (!part) return [];
    const candidates = uniq(strList(o.candidates)).filter(id => validIds.has(id)).slice(0, MAX_CANDIDATES_PER_PART);
    return [{ part, seen: str(o.seen), candidates }];
  });
}

// 사진을 붙일 후보를 고른다. 상한을 넘으면 각 부위의 앞 순위부터 고르게 채운다.
export function pickImageCandidates(parts: OotdPart[], getItem: (id: string) => ClothingItem | undefined): string[] {
  const picked: string[] = [];
  for (let rank = 0; rank < MAX_CANDIDATES_PER_PART; rank++) {
    for (const p of parts) {
      const id = p.candidates[rank];
      if (!id || picked.includes(id) || !getItem(id)?.image_url) continue;
      if (picked.length >= MAX_CANDIDATE_IMAGES) return picked;
      picked.push(id);
    }
  }
  return picked;
}

// ─── 2단계: 사진끼리 비교해 확정 ─────────────────────────────────────

export function buildMatchPrompt(
  parts: OotdPart[],
  getItem: (id: string) => ClothingItem | undefined,
  customCats: Record<string, string>,
  styleContext: string,
): string {
  const block = parts.map((p, n) => {
    const cands = p.candidates.map(id => {
      const item = getItem(id);
      return item ? `  - ${id}: ${describeItem(item, customCats)}` : "";
    }).filter(Boolean).join("\n");
    return `${n}. ${p.part} — ${p.seen || "설명 없음"}\n${cands || "  - (옷장에 후보 없음)"}`;
  }).join("\n");

  return `첫 번째 사진이 오늘 착장이고, 그 뒤는 옷장에 있는 후보들의 사진이야 (사진 앞에 id를 적어뒀어).
착장 사진 속 옷과 후보 사진을 직접 비교해서, 부위마다 어느 옷인지 정해줘.

부위별 후보:
${block || "(없음)"}

비교 방법:
- 이름보다 사진을 믿어. 칼라·단추·주머니 위치, 무늬, 로고, 기장, 핏, 소재감을 하나씩 대조해.
- 색은 조명에 따라 달라져. 색 하나만 다르다고 바로 빼지 말고 다른 특징도 같이 봐.
- 후보 사진이 없는 옷은 이름과 색으로만 판단하고, 그것만으로 구분되지 않으면 unsure로 해.

판정 (status):
- "match": 같은 옷이라고 볼 근거가 사진에 있다. id에 하나만 적어.
- "unsure": 후보 중에 있을 것 같은데 하나로 못 좁히겠다. options에 가능성 높은 순서로 적어. 억지로 고르지도, 빼지도 마. 내가 직접 고를 거야.
- "none": 후보 중에 없다. 옷장에 없는 옷이니 name(짧은 한국어 이름), cat, color를 적어.
  cat은 다음 중 하나: ${CAT_KEYS}

description: 전체 모습을 한국어 1-2문장으로. 사진에 보이는 만큼만 써. 안에 입어서 조금만 보이는 옷은 보이는 정도 그대로 말해.
${styleContext ? `feedback: 아래 스타일 기준으로 오늘 착장을 한국어 1-2문장으로 평가해. 실제로 겉에 보이는 색과 비율을 기준으로 하고, 거의 안 보이는 옷의 색은 조합 근거로 삼지 마.

[스타일 기준]
${styleContext}` : "feedback: null로 둬."}

index는 위 부위 번호야. id와 options에는 그 부위의 후보 id만 써. JSON만 반환:
{"parts": [{"index": 0, "status": "match", "id": "id1"}, {"index": 1, "status": "unsure", "options": ["id2", "id3"]}, {"index": 2, "status": "none", "name": "흰 반팔 티셔츠", "cat": "shortTees", "color": "화이트"}], "description": "...", "feedback": ${styleContext ? '"..."' : "null"}}`;
}

export function parseMatch(raw: Record<string, unknown>, parts: OotdPart[]): OotdMatch {
  const items: string[] = [];
  const uncertain: OotdUncertain[] = [];
  const unknowns: OotdUnknown[] = [];
  const byIndex = new Map<number, Record<string, unknown>>();
  if (Array.isArray(raw.parts)) {
    for (const p of raw.parts) {
      if (p && typeof p === "object" && typeof (p as { index?: unknown }).index === "number") {
        byIndex.set((p as { index: number }).index, p as Record<string, unknown>);
      }
    }
  }

  parts.forEach((part, n) => {
    const v = byIndex.get(n);
    const status = str(v?.status);
    const id = str(v?.id);
    if (status === "match" && part.candidates.includes(id)) {
      items.push(id);
    } else if (status === "none") {
      const [u] = normalizeUnknowns([{ ...v, name: str(v?.name) || part.seen || part.part }]);
      if (u) unknowns.push(u);
    } else if (part.candidates.length) {
      // unsure이거나, 답이 빠졌거나, 후보에 없는 id를 적은 경우 — 버리지 않고 사용자에게 묻는다
      const options = uniq(strList(v?.options)).filter(o => part.candidates.includes(o));
      uncertain.push({ part: part.part, seen: part.seen, options: options.length ? options : part.candidates });
    } else {
      unknowns.push({ name: part.seen || part.part });
    }
  });

  const confirmed = uniq(items);
  return {
    items: confirmed,
    // 다른 부위에서 이미 확정된 옷은 선택지에서 뺀다
    uncertain: uncertain
      .map(u => ({ ...u, options: u.options.filter(o => !confirmed.includes(o)) }))
      .filter(u => u.options.length > 0),
    unknowns,
    description: str(raw.description),
    feedback: str(raw.feedback) || undefined,
  };
}

// ─── 저장할 때 붙이는 코디 코멘트 ────────────────────────────────────

export function buildCommentPrompt(itemLines: string[], styleContext: string, hasPhoto: boolean): string {
  const list = itemLines.join("\n");
  const style = styleContext ? `\n[스타일 기준]\n${styleContext}\n` : "";
  const ask = styleContext
    ? "스타일 기준에 맞는지, 잘 어울리는 점이나 개선 팁을 한국어 2문장 이내로 짧게 말해줘."
    : "옷들이 어떻게 어울리는지 한국어 1-2문장으로 담백하게 말해줘. 주관적인 평가나 개선 팁은 쓰지 마.";

  if (hasPhoto) {
    return `오늘 착장 사진을 보고 코디 코멘트를 써줘. ${ask}

입은 옷 (내가 확인한 목록):
${list}
${style}
규칙:
- 사진에 보이는 모습을 기준으로 말해. 목록은 옷 이름을 확인하는 용도야.
- 안에 입어서 거의 안 보이는 옷은 색 조합의 근거로 삼지 마. 언급한다면 보이는 만큼만 (예: 목둘레에 살짝 보이는 흰색).
- 사진에서 확인되지 않는 것은 쓰지 마.
- 답변만 써줘.`;
  }
  return `오늘 입은 옷 목록을 보고 코디 코멘트를 써줘. ${ask}

${list}
${style}
규칙:
- 사진이 없어서 겹쳐 입은 순서와 얼마나 보이는지는 알 수 없어. 겉에 보이는 모습을 아는 것처럼 쓰지 마.
- 답변만 써줘.`;
}
