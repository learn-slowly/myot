"use client";

// 착용 데이터로 보는 세 가지: 자주 입는 옷 / 오래 안 입은 옷 / 한 번도 안 입은 옷

import type { ClothingItem } from "@/data/closet";
import { statBox, cardTitle, chip, DAY_MS } from "./statStyles";

const LONG_UNWORN_DAYS = 60;

export function WearStats({ allItems, wearData }: {
  allItems: ClothingItem[];
  wearData: { counts: Record<string, number>; lastDates: Record<string, string> };
}) {
  const { counts, lastDates } = wearData;
  const now = Date.now();

  const neverWorn = allItems.filter(i => !counts[i.id]);
  const mostWorn = allItems
    .filter(i => counts[i.id])
    .sort((a, b) => (counts[b.id] || 0) - (counts[a.id] || 0))
    .slice(0, 5);
  const longUnworn = allItems
    .filter(i => {
      const last = lastDates[i.id];
      return last ? (now - new Date(last).getTime()) / DAY_MS > LONG_UNWORN_DAYS : false;
    })
    .sort((a, b) => (lastDates[a.id] || "").localeCompare(lastDates[b.id] || ""));

  return <>
    {mostWorn.length > 0 && (
      <div style={{ ...statBox, marginBottom: 8 }}>
        <div style={cardTitle}>자주 입는 옷 TOP 5</div>
        {mostWorn.map(i => (
          <div key={i.id} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: "#555", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</span>
            <div style={{ flex: 1.5, height: 6, borderRadius: 3, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
              <div style={{ width: `${(counts[i.id] / (counts[mostWorn[0].id] || 1)) * 100}%`, height: "100%", borderRadius: 3, background: "#6B2D3E" }} />
            </div>
            <span style={{ fontSize: 11, color: "#888", minWidth: 30, textAlign: "right" }}>{counts[i.id]}회</span>
          </div>
        ))}
      </div>
    )}

    {longUnworn.length > 0 && (
      <div style={{ ...statBox, marginBottom: 8, borderColor: "rgba(196,149,43,0.3)" }}>
        <div style={{ ...cardTitle, color: "#C4952B" }}>{LONG_UNWORN_DAYS}일 넘게 안 입은 옷</div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {longUnworn.map(i => {
            const days = Math.floor((now - new Date(lastDates[i.id]).getTime()) / DAY_MS);
            return <span key={i.id} style={chip("#C4952B", "rgba(196,149,43,0.1)")}>{i.name} ({days}일)</span>;
          })}
        </div>
      </div>
    )}

    {neverWorn.length > 0 && (
      <div style={{ ...statBox, borderColor: "rgba(0,0,0,0.1)" }}>
        <div style={{ ...cardTitle, color: "#888" }}>아직 안 입은 옷 ({neverWorn.length})</div>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          {neverWorn.slice(0, 15).map(i => <span key={i.id} style={chip("#888", "rgba(0,0,0,0.04)")}>{i.name}</span>)}
          {neverWorn.length > 15 && <span style={{ fontSize: 10, color: "#aaa" }}>+{neverWorn.length - 15}개</span>}
        </div>
      </div>
    )}
  </>;
}
