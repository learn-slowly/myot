"use client";

// 앱 전체 상태의 조립 지점.
// 기능별 알맹이는 hooks/ 아래로 나눠져 있고, 여기서는
//   (1) 어느 탭·어떤 필터를 보고 있는지 같은 화면 상태
//   (2) 기능끼리 이어주는 연결 (찜 → 옷장, 찜 → 살/말, OOTD 미등록 → 옷장, 추천 → OOTD)
// 두 가지만 담당한다. 새 기능은 hooks/에 새 파일로 만들고 여기서 합칠 것.

import { useState, useEffect } from "react";
import { type Season, type Mood, type CategoryKey, type ClothingItem } from "@/data/closet";
import { getCurrentSeason, guessCategory, extractHttpUrl } from "@/lib/utils";
import { useClosetData } from "./hooks/useClosetData";
import { useWeather } from "./hooks/useWeather";
import { useItems } from "./hooks/useItems";
import { useOotd } from "./hooks/useOotd";
import { useBuyOrNot } from "./hooks/useBuyOrNot";
import { useWishlist } from "./hooks/useWishlist";
import { useOutfit } from "./hooks/useOutfit";
import type { OotdUnknown } from "@/types";

export type View = "ootd" | "closet" | "mood" | "buyornot" | "wishlist" | "letgo";

export type App = ReturnType<typeof useAppState>;

function consumeShareUrl(): string | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const raw = [params.get("url"), params.get("text"), params.get("title")].filter(Boolean).join(" ");
  const url = extractHttpUrl(raw);
  if (!url) return null;
  const next = new URL(window.location.href);
  next.searchParams.delete("url");
  next.searchParams.delete("text");
  next.searchParams.delete("title");
  const qs = next.searchParams.toString();
  window.history.replaceState({}, "", next.pathname + (qs ? `?${qs}` : "") + next.hash);
  return url;
}

export function useAppState() {
  // ─── 화면 상태 ───────────────────────────────────────────────────
  const [view, setView] = useState<View>("closet");
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [closetFilter, setClosetFilter] = useState<"all" | Season>("all");
  const [expandedCat, setExpandedCat] = useState<CategoryKey | null>(null);
  const [closetViewMode, setClosetViewMode] = useState<"category" | "date">("category");

  // 비움 탭 화면 상태 (목록·저장은 LetgoTab이 직접 처리)
  const [letgoAdding, setLetgoAdding] = useState(false);
  const [letgoSearch, setLetgoSearch] = useState("");
  const [letgoRecCat, setLetgoRecCat] = useState<string>("all");

  // 옷장 통계 화면 상태
  const [showClosetStats, setShowClosetStats] = useState(false);
  const [styleAnalysis, setStyleAnalysis] = useState<string | null>(null);
  const [analyzingStyle, setAnalyzingStyle] = useState(false);
  const [statsSeason, setStatsSeason] = useState<string>(() => { const s = getCurrentSeason(); const y = new Date().getFullYear(); return `${y}-${s}`; });
  const [statsYear, setStatsYear] = useState<number>(new Date().getFullYear());

  // 내 스타일 설정 창 (헤더 버튼으로 다시 열 수 있음)
  const [showStyleProfile, setShowStyleProfile] = useState(false);

  // ─── 기능별 훅 ───────────────────────────────────────────────────
  const data = useClosetData();
  const { allItems, wishlist, wishStatuses, customCats, getItem, fetchData, profile } = data;

  const weather = useWeather();
  const items = useItems({ fetchData });
  const ootd = useOotd({ allItems, customCats, getItem, fetchData, profile });
  // 오늘의 한 벌 추천. 날씨·옷장·스타일 기준을 한자리에서 받는다
  const outfit = useOutfit({ allItems, weather: weather.weather, profile, ootdLogs: data.ootdLogs });

  const { showInBuyOrNot, analyzeFromUrl, ...buy } = useBuyOrNot({ allItems, wishlist, view, profile });

  const wish = useWishlist({
    wishStatuses,
    fetchData,
    // 찜 → 옷장으로 졸업시킨 직후: 필터에 걸려 안 보이는 일이 없게 하고
    // 방금 넣은 카테고리를 펼쳐서 바로 찾을 수 있게 한다
    onMovedToCloset: (cat) => {
      setClosetFilter("all");
      setExpandedCat(cat);
      setView("closet");
    },
    // 찜 → 살/말 판단으로 넘기기
    onJudge: (imageUrl) => {
      showInBuyOrNot(imageUrl);
      setView("buyornot");
    },
  });

  // 쇼핑몰에서 공유하기 / ?url= 로 열면 살/말 탭에서 바로 판단
  useEffect(() => {
    const url = consumeShareUrl();
    if (!url) return;
    setView("buyornot");
    analyzeFromUrl(url);
  }, [analyzeFromUrl]);

  const saveItem = async (item: ClothingItem) => {
    await items.saveItem(item);
    ootd.attachRegisteredItem(item);
  };

  const registerUnknown = (unknown: OotdUnknown) => {
    ootd.beginRegisterUnknown(unknown);
    items.startAddItem({
      name: unknown.name,
      cat: unknown.cat || guessCategory(unknown.name),
      color: unknown.color,
      season: [getCurrentSeason()],
    });
  };

  const closeItemModal = () => {
    items.setEditingItem(null);
    items.setAddingItem(false);
    items.setAddingDraft(null);
    ootd.cancelRegisterUnknown();
  };

  const wearTodayOutfit = () => {
    if (!outfit.outfit) return;
    ootd.setOotdResult({
      items: outfit.outfit.items.map(i => i.id),
      description: outfit.outfit.reason,
    });
    ootd.setOotdStatsView(false);
    setView("ootd");
  };

  return {
    view, setView,
    selectedMood, setSelectedMood,
    closetFilter, setClosetFilter,
    expandedCat, setExpandedCat,
    closetViewMode, setClosetViewMode,
    letgoAdding, setLetgoAdding, letgoSearch, setLetgoSearch, letgoRecCat, setLetgoRecCat,
    showClosetStats, setShowClosetStats, styleAnalysis, setStyleAnalysis,
    analyzingStyle, setAnalyzingStyle, statsSeason, setStatsSeason, statsYear, setStatsYear,
    showStyleProfile, setShowStyleProfile,
    ...data,
    ...weather,
    ...items,
    ...ootd,
    ...buy,
    analyzeFromUrl,
    ...wish,
    ...outfit,
    saveItem,
    registerUnknown,
    closeItemModal,
    wearTodayOutfit,
  };
}
