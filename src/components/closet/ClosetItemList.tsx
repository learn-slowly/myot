"use client";

// 옷 목록. 종류별 보기와 입고순 보기가 같은 접이식 카드를 쓴다.

import { CATEGORIES, type ClothingItem } from "@/data/closet";
import { supabase } from "@/lib/db";
import type { App } from "@/app/useAppState";
import { ItemCard } from "@/components/ItemCard";

function CollapsibleGroup({ groupKey, label, items, app }: {
  groupKey: string;
  label: string;
  items: ClothingItem[];
  app: App;
}) {
  const {
    expandedCat, setExpandedCat, itemLabel, wearData, fetchData,
    setEditingItem, setImageTargetId, itemImageInputRef,
  } = app;
  const isOpen = expandedCat === groupKey;

  return (
    <div style={{ background: "rgba(255,255,255,0.5)", borderRadius: 14, border: "1px solid rgba(0,0,0,0.06)", overflow: "hidden" }}>
      <button onClick={() => setExpandedCat(isOpen ? null : groupKey)} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", padding: "14px 18px", border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit" }}>
        <span style={{ fontSize: 14, fontWeight: 600, color: "#2A2A2A" }}>{label}</span>
        <span style={{ fontSize: 12, color: "#888" }}>{items.length}개 {isOpen ? "▲" : "▼"}</span>
      </button>
      {isOpen && (
        <div style={{ padding: "0 12px 12px", display: "flex", flexDirection: "column", gap: 6 }}>
          {items.map(i => (
            <ItemCard
              key={i.id}
              item={i}
              imageUrl={i.image_url}
              label={itemLabel(i)}
              onEdit={() => setEditingItem(i)}
              onAddPhoto={() => { setImageTargetId(i.id); itemImageInputRef.current?.click(); }}
              onRemovePhoto={() => { supabase.from("clothing_items").update({ image_url: null }).eq("id", i.id).then(() => fetchData()); }}
              wearCount={wearData.counts[i.id] || 0}
              lastWorn={wearData.lastDates[i.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function ClosetItemList({ app }: { app: App }) {
  const { allItems, customCats, closetFilter, closetViewMode } = app;

  // 시즌 정보가 없는 옷은 어느 시즌 필터에서도 빠지지 않게 남긴다
  const bySeason = (i: ClothingItem) => closetFilter === "all" || !i.season || i.season.includes(closetFilter);

  const groups: { key: string; label: string; items: ClothingItem[] }[] = [];

  if (closetViewMode === "category") {
    for (const [ck, catLabel] of Object.entries({ ...CATEGORIES, ...customCats })) {
      const items = allItems.filter(i => i.cat === ck).filter(bySeason);
      if (items.length) groups.push({ key: ck, label: catLabel, items });
    }
  } else {
    // 구매한 달로 묶는다. 날짜가 없는 옷은 맨 아래로.
    const grouped: Record<string, ClothingItem[]> = {};
    allItems.filter(bySeason).forEach(i => {
      const key = i.purchased_at ? i.purchased_at.slice(0, 7) : "미입력";
      (grouped[key] ??= []).push(i);
    });
    const keys = Object.keys(grouped).sort((a, b) =>
      a === "미입력" ? 1 : b === "미입력" ? -1 : b.localeCompare(a)
    );
    for (const key of keys) {
      groups.push({
        key,
        label: key === "미입력" ? "날짜 미입력" : `${key.replace("-", "년 ")}월`,
        items: [...grouped[key]].sort((a, b) => (b.purchased_at || "").localeCompare(a.purchased_at || "")),
      });
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {groups.map(g => <CollapsibleGroup key={g.key} groupKey={g.key} label={g.label} items={g.items} app={app} />)}
    </div>
  );
}
