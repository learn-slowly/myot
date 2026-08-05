"use client";

// 이번 시즌 옷을 실제로 몇 벌이나 입었는지 (북극성 지표) +
// 시즌 옷인데 아직 안 입은 것 = 입거나 비울 후보

import { SEASONS, type ClothingItem } from "@/data/closet";
import { getCurrentSeason } from "@/lib/utils";
import { statBox, chip } from "./statStyles";

export function SeasonUsageCard({ allItems, wearCounts }: {
  allItems: ClothingItem[];
  wearCounts: Record<string, number>;
}) {
  const cur = getCurrentSeason();
  const seasonItems = allItems.filter(i => i.season?.includes(cur) && i.cat !== "accessories");
  // 시즌 옷이 너무 적으면 비율이 의미 없다
  if (seasonItems.length < 3) return null;

  const wornCount = seasonItems.filter(i => wearCounts[i.id]).length;
  const pct = Math.round((wornCount / seasonItems.length) * 100);
  const neverWorn = seasonItems.filter(i => !wearCounts[i.id]);

  return (
    <div style={{ ...statBox, marginBottom: 8 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "#2A2A2A" }}>{SEASONS[cur]} 옷 활용률</span>
        <span style={{ fontSize: 13, fontWeight: 700, color: "#6B2D3E" }}>{pct}% <span style={{ fontSize: 11, color: "#aaa", fontWeight: 400 }}>({wornCount}/{seasonItems.length})</span></span>
      </div>
      <div style={{ height: 8, borderRadius: 4, background: "rgba(0,0,0,0.06)", overflow: "hidden", marginBottom: neverWorn.length ? 8 : 0 }}>
        <div style={{ width: `${pct}%`, height: "100%", borderRadius: 4, background: pct >= 60 ? "#4A7C59" : "#C4952B", transition: "width 0.3s" }} />
      </div>
      {neverWorn.length > 0 && <>
        <div style={{ fontSize: 11, color: "#C4952B", marginBottom: 5 }}>{SEASONS[cur]} 옷인데 아직 안 입은 {neverWorn.length}벌 — 입어보거나 비울까?</div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {neverWorn.slice(0, 12).map(i => <span key={i.id} style={chip("#C4952B", "rgba(196,149,43,0.1)")}>{i.name}</span>)}
          {neverWorn.length > 12 && <span style={{ fontSize: 10, color: "#aaa" }}>+{neverWorn.length - 12}</span>}
        </div>
      </>}
    </div>
  );
}
