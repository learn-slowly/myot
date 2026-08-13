"use client";

// "오늘 뭐 입지" — 물어본 그 순간에 한 벌을 만든다.
//
// 예전 방식은 옷을 새로 살 때마다 조합 묶음을 만들어 DB(combos)에 쌓아두고
// 그 재고를 시즌으로 걸러 보여줬다. 그래서
//   (1) 3월에 만든 조합을 8월에도 보고 있었고
//   (2) 오늘 기온이 추천에 아무 영향을 못 줬고
//   (3) "상의는 이 중에, 신발은 저 중에" 식이라 고를 거리를 더 늘었다.
// 여기서는 저장하지 않는다. 누를 때마다 오늘 날씨로 새로 만든다.
// 아침 동안 다시 보려면 오늘 날짜 키로 sessionStorage에만 잠깐 둔다 (DB에는 안 쌓음).

import { useState, useCallback, useEffect } from "react";
import { MOODS, SEASONS, type ClothingItem, type Mood, type Season } from "@/data/closet";
import { getCurrentSeason } from "@/lib/utils";
import { buildOutfitPrompt, type OutfitPick } from "@/lib/prompts";
import type { OotdLog, UserProfile, Weather } from "@/types";

// 기온으로 시즌을 정한다. 15~25도 사이는 달을 보고 봄/가을을 가른다.
export function seasonFromTemp(temp: number): Season {
  if (temp >= 25) return "summer";
  if (temp >= 15) return new Date().getMonth() < 6 ? "spring" : "fall";
  return "winter";
}

export interface TodayOutfit {
  items: ClothingItem[];          // 화면에 사진으로 보여줄 순서대로 (상의 → 하의 → 아우터 → 신발 → 잡화)
  bottom: ClothingItem;
  top: ClothingItem;
  outer: ClothingItem | null;
  shoes: ClothingItem;
  extra: ClothingItem | null;
  reason: string;
}

const SESSION_KEY = "myot-today-outfit";
const todayKey = () => new Date().toISOString().split("T")[0];

function readSavedOutfit(allItems: ClothingItem[]): TodayOutfit | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      date: string;
      ids: { top: string; bottom: string; outer: string | null; shoes: string; extra: string | null };
      reason: string;
    };
    if (parsed.date !== todayKey()) return null;
    const find = (id: string | null) => (id ? allItems.find(i => i.id === id) ?? null : null);
    const top = find(parsed.ids.top);
    const bottom = find(parsed.ids.bottom);
    const shoes = find(parsed.ids.shoes);
    if (!top || !bottom || !shoes) return null;
    const outer = find(parsed.ids.outer);
    const extra = find(parsed.ids.extra);
    const items = [top, bottom, outer, shoes, extra].filter((i): i is ClothingItem => !!i);
    return { items, top, bottom, outer, shoes, extra, reason: parsed.reason || "" };
  } catch {
    return null;
  }
}

function writeSavedOutfit(outfit: TodayOutfit) {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      date: todayKey(),
      ids: {
        top: outfit.top.id,
        bottom: outfit.bottom.id,
        outer: outfit.outer?.id ?? null,
        shoes: outfit.shoes.id,
        extra: outfit.extra?.id ?? null,
      },
      reason: outfit.reason,
    }));
  } catch { /* quota / private mode */ }
}

function clearSavedOutfit() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch { /* private mode */ }
}


export function useOutfit({ allItems, weather, profile, ootdLogs }: {
  allItems: ClothingItem[];
  weather: Weather | null;
  profile: UserProfile | null;
  ootdLogs: OotdLog[];
}) {
  const [outfit, setOutfit] = useState<TodayOutfit | null>(null);
  const [outfitLoading, setOutfitLoading] = useState(false);
  const [outfitError, setOutfitError] = useState<string | null>(null);
  const [outfitFocus, setOutfitFocus] = useState<ClothingItem | null>(null);
  // 직전 추천에 쓰인 옷 — "다른 거 보여줘"를 눌렀을 때 같은 걸 또 주지 않도록 넘긴다
  const [lastItems, setLastItems] = useState<ClothingItem[]>([]);
  const [restored, setRestored] = useState(false);

  useEffect(() => {
    if (restored || allItems.length === 0) return;
    const saved = readSavedOutfit(allItems);
    if (saved) {
      setOutfit(saved);
      setLastItems(saved.items);
    }
    setRestored(true);
  }, [allItems, restored]);

  const pickOutfit = useCallback(async ({ mood, focusItem, another }: {
    mood?: Mood | null;
    focusItem?: ClothingItem | null;
    another?: boolean;
  } = {}) => {
    if (allItems.length === 0) {
      setOutfitError("옷장이 비어 있어. 옷을 먼저 등록해줘.");
      return;
    }
    const focus = focusItem !== undefined ? focusItem : outfitFocus;
    setOutfitFocus(focus ?? null);
    setOutfitLoading(true);
    setOutfitError(null);

    try {
      const temp = weather?.temp ?? null;
      const season = temp !== null ? seasonFromTemp(temp) : getCurrentSeason();
      const today = new Date();

      // 최근 5번 기록에 나온 옷은 되도록 피한다 (같은 옷만 도는 걸 막는 장치)
      const recentIds = new Set(ootdLogs.slice(0, 5).flatMap(l => l.items));
      const recentNames = allItems.filter(i => recentIds.has(i.id)).map(i => i.name).slice(0, 12);

      const prompt = buildOutfitPrompt({
        items: allItems,
        temp,
        weatherDesc: weather?.desc ?? null,
        seasonLabel: SEASONS[season],
        moodLabel: mood ? MOODS[mood] : null,
        profile,
        recentNames,
        excludeItems: another ? lastItems : [],
        focusItem: focus ?? null,
        todayLabel: `${today.getMonth() + 1}월 ${today.getDate()}일`,
      });

      const res = await fetch("/api/analyze-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) throw new Error("AI 호출 실패");

      const data = await res.json();
      const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const pick = JSON.parse(clean) as OutfitPick;

      const find = (id: string | null | undefined) => (id ? allItems.find(i => i.id === id) ?? null : null);
      const top = find(pick.top);
      const bottom = find(pick.bottom);
      const shoes = find(pick.shoes);
      // 상의·하의·신발이 하나라도 비면 화면에 반쪽짜리를 띄우지 않는다
      if (!top || !bottom || !shoes) throw new Error("옷을 제대로 못 골랐어");

      const outer = find(pick.outer);
      const extra = find(pick.extra);
      const items = [top, bottom, outer, shoes, extra].filter((i): i is ClothingItem => !!i);

      const next = { items, top, bottom, outer, shoes, extra, reason: pick.reason || "" };
      setOutfit(next);
      setLastItems(items);
      writeSavedOutfit(next);
    } catch (err) {
      console.error("Outfit pick error:", err);
      setOutfitError("추천을 만들지 못했어. 다시 눌러줘.");
    } finally {
      setOutfitLoading(false);
    }
  }, [allItems, weather, profile, ootdLogs, lastItems, outfitFocus]);

  const clearOutfitFocus = useCallback(() => setOutfitFocus(null), []);

  const clearOutfit = useCallback(() => {
    clearSavedOutfit();
    setOutfit(null);
    setOutfitError(null);
    setLastItems([]);
  }, []);

  return { outfit, outfitLoading, outfitError, outfitFocus, pickOutfit, clearOutfitFocus, clearOutfit };
}
