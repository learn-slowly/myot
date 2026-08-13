"use client";

// "뭐?" 탭 — 오늘 뭐 입을지 한 벌만 보여준다.
// 미리 만들어둔 조합 재고를 보여주던 화면이었는데, 그 조합은 6개월간 한 번도 저장되지 않았다.
// 지금은 누를 때마다 오늘 기온으로 새로 만들고, 옷 사진을 같이 보여준다.

import type { CSSProperties } from "react";
import { MOODS, SEASONS, type Mood, type ClothingItem } from "@/data/closet";
import { seasonFromTemp } from "@/app/hooks/useOutfit";
import { getCurrentSeason } from "@/lib/utils";
import type { App } from "@/app/useAppState";
import { ColorDot } from "@/components/ColorDot";

// 추천 한 벌을 사진으로 보여주는 칸. 사진이 없으면 색 점으로 대신한다.
function OutfitSlot({ label, item }: { label: string; item: ClothingItem | null }) {
  if (!item) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, width: 88 }}>
      <div style={{ width: 88, height: 88, borderRadius: 12, overflow: "hidden", background: "rgba(0,0,0,0.04)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(0,0,0,0.06)" }}>
        {item.image_url
          ? <img src={item.image_url} alt={item.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          : item.color ? <ColorDot color={item.color} size={32} /> : <span style={{ fontSize: 20, color: "#CCC" }}>◫</span>}
      </div>
      <div style={{ fontSize: 10, color: "#C4952B", fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 11, color: "#2A2A2A", textAlign: "center", lineHeight: 1.35 }}>{item.name}</div>
    </div>
  );
}

export function MoodTab({ app }: { app: App }) {
  const {
    weather, weatherLoading, selectedMood, setSelectedMood,
    allItems, wearData,
    outfit, outfitLoading, outfitError, outfitFocus, pickOutfit, clearOutfitFocus, clearOutfit,
    wearTodayOutfit,
  } = app;

  const season = weather ? seasonFromTemp(weather.temp) : getCurrentSeason();

  // 요즘 뜸했던 옷 — 3주 넘게 안 입은 것 중 착용 횟수가 적은 순
  const now = Date.now();
  const neglected = allItems
    .filter(i => i.cat !== "accessories" && i.season?.includes(season))
    .map(i => ({ i, last: wearData.lastDates[i.id], count: wearData.counts[i.id] || 0 }))
    .filter(c => c.last && (now - new Date(c.last).getTime()) / 86400000 > 21)
    .sort((a, b) => a.count - b.count || (a.last || "").localeCompare(b.last || ""))
    .slice(0, 3);

  const primaryBtn = (filled: boolean): CSSProperties => ({
    width: "100%", padding: 14, borderRadius: 12, cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 600,
    border: filled ? "none" : "1.5px dashed rgba(0,0,0,0.15)",
    background: filled ? "#2A2A2A" : "transparent",
    color: filled ? "#F5F0E1" : "#888",
  });

  return (
    <div>
      {/* 날씨 카드 */}
      {weather && (
        <div style={{ background: "rgba(255,255,255,0.7)", borderRadius: 14, padding: "16px 20px", marginBottom: 16, border: "1px solid rgba(0,0,0,0.06)", display: "flex", alignItems: "center", gap: 14 }}>
          <span style={{ fontSize: 36 }}>{weather.icon}</span>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: "#2A2A2A" }}>{weather.temp}°C</div>
            <div style={{ fontSize: 12, color: "#888" }}>{weather.desc} · {SEASONS[season]} 옷차림</div>
          </div>
        </div>
      )}
      {weatherLoading && <div style={{ fontSize: 12, color: "#888", marginBottom: 12 }}>날씨 확인 중...</div>}

      {/* 살리고 싶은 옷을 고른 상태 */}
      {outfitFocus && (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, background: "rgba(196,149,43,0.08)", borderRadius: 10, padding: "8px 12px" }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: "#C4952B" }}>👕 {outfitFocus.name} 넣어서 추천</span>
          <button onClick={clearOutfitFocus} style={{ fontSize: 12, color: "#888", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", flexShrink: 0 }}>✕ 해제</button>
        </div>
      )}

      {/* 추천 결과 */}
      {outfitLoading && (
        <div style={{ textAlign: "center", padding: 40, color: "#C4952B", fontSize: 13 }}>오늘 날씨로 한 벌 고르는 중...</div>
      )}

      {!outfitLoading && outfit && (
        <div style={{ background: "rgba(255,255,255,0.7)", borderRadius: 14, padding: "18px 16px", marginBottom: 12, border: "1px solid rgba(0,0,0,0.06)" }}>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", justifyContent: "center", marginBottom: 14 }}>
            <OutfitSlot label="상의" item={outfit.top} />
            <OutfitSlot label="하의" item={outfit.bottom} />
            <OutfitSlot label="아우터" item={outfit.outer} />
            <OutfitSlot label="신발" item={outfit.shoes} />
            <OutfitSlot label="같이" item={outfit.extra} />
          </div>
          {outfit.reason && (
            <div style={{ fontSize: 13, color: "#6B2D3E", fontWeight: 500, lineHeight: 1.6, textAlign: "center" }}>{outfit.reason}</div>
          )}
        </div>
      )}

      {!outfitLoading && outfitError && (
        <div style={{ textAlign: "center", padding: 20, color: "#E85D5D", fontSize: 13 }}>{outfitError}</div>
      )}

      {!outfitLoading && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {!outfit && (
            <button onClick={() => pickOutfit({ mood: selectedMood })} style={primaryBtn(true)}>오늘 뭐 입지</button>
          )}
          {outfit && (
            <>
              <button onClick={wearTodayOutfit} style={{ ...primaryBtn(true), background: "#6B2D3E" }}>이 조합으로 입었어</button>
              <button onClick={() => pickOutfit({ mood: selectedMood, another: true })} style={primaryBtn(false)}>다른 거 보여줘 ↻</button>
              <button onClick={clearOutfit} style={{ ...primaryBtn(false), fontSize: 12, fontWeight: 500, padding: 10 }}>이 추천 지우기</button>
            </>
          )}
        </div>
      )}

      {/* 기분은 선택 — 아침에 한 번 더 고르게 두지 않음 */}
      <div style={{ fontSize: 12, color: "#888", margin: "18px 0 8px" }}>기분 (선택)</div>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {Object.entries(MOODS).map(([k, v]) => (
          <button key={k} onClick={() => setSelectedMood(selectedMood === k ? null : k as Mood)} style={{
            padding: "8px 14px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: "inherit",
            background: selectedMood === k ? "#2A2A2A" : "rgba(255,255,255,0.7)",
            color: selectedMood === k ? "#F5F0E1" : "#555",
            fontWeight: 500, fontSize: 13, boxShadow: "0 1px 3px rgba(0,0,0,0.06)", transition: "all 0.2s",
          }}>{v}</button>
        ))}
      </div>

      {/* 요즘 뜸했던 옷 — 탭하면 그 옷을 넣어서 다시 추천 */}
      {neglected.length >= 2 && (
        <div style={{ background: "rgba(196,149,43,0.06)", borderRadius: 14, padding: "12px 16px", marginTop: 4, border: "1px solid rgba(196,149,43,0.15)" }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#C4952B", marginBottom: 8 }}>요즘 뜸했던 옷 — 오늘 살려볼까? <span style={{ fontWeight: 400, fontSize: 10, color: "#B0A090" }}>(탭하면 이 옷으로 추천)</span></div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            {neglected.map(({ i, last }) => {
              const days = Math.floor((now - new Date(last!).getTime()) / 86400000);
              return (
                <div key={i.id} onClick={() => pickOutfit({ mood: selectedMood, focusItem: i })} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", padding: "5px 6px", margin: "0 -6px", borderRadius: 8, background: outfitFocus?.id === i.id ? "rgba(196,149,43,0.18)" : "transparent" }}>
                  {i.image_url ? <img src={i.image_url} alt={i.name} style={{ width: 28, height: 28, borderRadius: 6, objectFit: "cover" }} /> : i.color ? <ColorDot color={i.color} size={16} /> : null}
                  <span style={{ flex: 1, fontSize: 12, color: "#2A2A2A", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{i.name}</span>
                  <span style={{ fontSize: 10, color: "#C4952B", flexShrink: 0 }}>{days}일째</span>
                  <span style={{ fontSize: 12, color: "#C4952B", flexShrink: 0 }}>›</span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
