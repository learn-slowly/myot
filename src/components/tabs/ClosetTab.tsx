"use client";

// 옷장 탭 껍데기. 상단 버튼·필터만 두고, 통계와 목록은 components/closet/ 아래에 있다.

import { useState } from "react";
import { SEASONS, type Season } from "@/data/closet";
import { OrderImportModal } from "@/components/OrderImportModal";
import type { App } from "@/app/useAppState";
import { Pill } from "@/components/Pill";
import { ClosetStats } from "@/components/closet/ClosetStats";
import { ClosetItemList } from "@/components/closet/ClosetItemList";

const banner = (color: string, bg: string, border: string) => ({
  padding: "8px 16px", marginBottom: 12, borderRadius: 10,
  background: bg, border: `1px solid ${border}`,
  fontSize: 12, color, textAlign: "center" as const,
});

export function ClosetTab({ app }: { app: App }) {
  const {
    allItems, customCats, fetchData,
    imageUploading, generatingCombos,
    showClosetStats, setShowClosetStats,
    closetFilter, setClosetFilter, closetViewMode, setClosetViewMode,
    setAddingItem,
  } = app;
  const [showImport, setShowImport] = useState(false);

  return (
    <div>
      {imageUploading && <div style={banner("#C4952B", "rgba(196,149,43,0.1)", "rgba(196,149,43,0.2)")}>사진 업로드 중...</div>}
      {generatingCombos && <div style={banner("#6B2D3E", "rgba(107,45,62,0.08)", "rgba(107,45,62,0.15)")}>AI가 새 아이템으로 코디 조합 만드는 중...</div>}

      <button onClick={() => setShowImport(true)} style={{ width: "100%", marginBottom: 10, padding: 11, borderRadius: 10, border: "1.5px dashed rgba(107,45,62,0.25)", background: "rgba(107,45,62,0.03)", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 500, color: "#6B2D3E" }}>📥 주문내역으로 한번에 추가</button>
      {showImport && <OrderImportModal customCats={customCats} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); fetchData(); }} />}

      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
        <button onClick={() => setShowClosetStats(!showClosetStats)} style={{ fontSize: 12, color: "#6B2D3E", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 500 }}>{showClosetStats ? "통계 접기 ▲" : "옷장 통계 ▼"}</button>
      </div>
      {showClosetStats && <ClosetStats app={app} />}

      <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
        <Pill label="전체" active={closetFilter === "all"} onClick={() => setClosetFilter("all")} />
        {Object.entries(SEASONS).map(([k, v]) => (
          <Pill key={k} label={v} active={closetFilter === k} onClick={() => setClosetFilter(k as Season)} count={allItems.filter(i => i.season?.includes(k as Season)).length} />
        ))}
      </div>

      <div style={{ display: "flex", gap: 4, marginBottom: 12 }}>
        {([["category", "종류별"], ["date", "입고순"]] as const).map(([mode, label]) => (
          <button key={mode} onClick={() => setClosetViewMode(mode)} style={{ padding: "5px 12px", borderRadius: 6, border: "none", fontSize: 11, fontFamily: "inherit", cursor: "pointer", background: closetViewMode === mode ? "#2A2A2A" : "rgba(0,0,0,0.06)", color: closetViewMode === mode ? "#F5F0E1" : "#888", fontWeight: 500 }}>{label}</button>
        ))}
      </div>

      <ClosetItemList app={app} />

      <button onClick={() => setAddingItem(true)} style={{ width: "100%", marginTop: 16, padding: 14, borderRadius: 14, border: "2px dashed rgba(107,45,62,0.2)", background: "rgba(107,45,62,0.03)", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 500, color: "#6B2D3E" }}>+ 새 아이템 추가</button>
    </div>
  );
}
