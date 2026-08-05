"use client";

// 앱 전체 상태의 조립 지점.
// 기능별 알맹이는 hooks/ 아래로 나눠져 있고, 여기서는
//   (1) 어느 탭·어떤 필터를 보고 있는지 같은 화면 상태
//   (2) 기능끼리 이어주는 연결 (찜 → 옷장, 찜 → 살/말)
// 두 가지만 담당한다. 새 기능은 hooks/에 새 파일로 만들고 여기서 합칠 것.

import { useState } from "react";
import { type Season, type Mood, type CategoryKey } from "@/data/closet";
import { getCurrentSeason } from "@/lib/utils";
import { useClosetData } from "./hooks/useClosetData";
import { useWeather } from "./hooks/useWeather";
import { useItems } from "./hooks/useItems";
import { useOotd } from "./hooks/useOotd";
import { useBuyOrNot } from "./hooks/useBuyOrNot";
import { useWishlist } from "./hooks/useWishlist";

export type View = "ootd" | "closet" | "combo" | "mood" | "buyornot" | "wishlist" | "letgo";

export type App = ReturnType<typeof useAppState>;

export function useAppState() {
  // ─── 화면 상태 ───────────────────────────────────────────────────
  const [view, setView] = useState<View>("closet");
  const [comboSelections, setComboSelections] = useState<{ bottom?: string; top?: string; outer?: string }>({});
  const [selectedSeason, setSelectedSeason] = useState<Season | null>(null);
  const [selectedMood, setSelectedMood] = useState<Mood | null>(null);
  const [closetFilter, setClosetFilter] = useState<"all" | Season>("all");
  const [expandedCat, setExpandedCat] = useState<CategoryKey | null>(null);
  const [closetViewMode, setClosetViewMode] = useState<"category" | "date">("category");
  const [refreshKey, setRefreshKey] = useState(0);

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
  const items = useItems({ fetchData, profile, styleAnalysis });
  const ootd = useOotd({ allItems, customCats, getItem, fetchData });

  const { showInBuyOrNot, ...buy } = useBuyOrNot({ allItems, wishlist, view, profile });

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

  const activeSeason = selectedSeason || getCurrentSeason();

  return {
    view, setView,
    comboSelections, setComboSelections,
    selectedSeason, setSelectedSeason,
    selectedMood, setSelectedMood,
    closetFilter, setClosetFilter,
    expandedCat, setExpandedCat,
    closetViewMode, setClosetViewMode,
    refreshKey, setRefreshKey,
    letgoAdding, setLetgoAdding, letgoSearch, setLetgoSearch, letgoRecCat, setLetgoRecCat,
    showClosetStats, setShowClosetStats, styleAnalysis, setStyleAnalysis,
    analyzingStyle, setAnalyzingStyle, statsSeason, setStatsSeason, statsYear, setStatsYear,
    showStyleProfile, setShowStyleProfile,
    activeSeason,
    ...data,
    ...weather,
    ...items,
    ...ootd,
    ...buy,
    ...wish,
  };
}
