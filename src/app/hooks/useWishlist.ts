"use client";

// 찜(위시리스트) = 인박스. 여기서 옷장으로 졸업시키거나 살/말 판단으로 보낸다.

import { useState } from "react";
import type { CategoryKey, Season, WishItem } from "@/data/closet";
import { supabase } from "@/lib/db";
import type { WishStatus } from "@/types";

const STATUS_COLORS = ["#6B6B42", "#C47070", "#5A7BA0", "#4A7C59", "#C4952B", "#6B2D3E", "#8E8E8E"];

export function useWishlist({ wishStatuses, fetchData, onMovedToCloset, onJudge }: {
  wishStatuses: WishStatus[];
  fetchData: () => Promise<void>;
  onMovedToCloset: (cat: CategoryKey) => void;
  onJudge: (imageUrl: string) => void;
}) {
  const [newWish, setNewWish] = useState("");
  const [linkLoading, setLinkLoading] = useState(false);
  const [editingWish, setEditingWish] = useState<WishItem | null>(null);

  const addWish = async (name: string) => {
    await supabase.from("wish_items").insert({ name, status: "watch", note: "" });
    setNewWish(""); fetchData();
  };

  // 상품 링크 붙여넣기 → OG/JSON-LD로 사진·이름·가격 추출 → 확인 모달(임시 찜)
  const addWishFromLink = async (url: string) => {
    setLinkLoading(true);
    try {
      const res = await fetch("/api/parse-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url }) });
      const data = await res.json();
      if (!res.ok) { alert(data.error || "링크를 읽지 못했어요"); return; }
      setNewWish("");
      setEditingWish({ id: crypto.randomUUID(), name: data.name || "", price: data.price || "", image_url: data.image_url || undefined, link: data.link || url, status: "watch", note: "링크" });
    } catch {
      alert("링크 분석 중 오류가 났어요");
    } finally {
      setLinkLoading(false);
    }
  };

  const saveWish = async (w: WishItem) => {
    await supabase.from("wish_items").upsert({ id: w.id, name: w.name, price: w.price || null, status: w.status, note: w.note || "", link: w.link || null, image_url: w.image_url || null });
    setEditingWish(null); fetchData();
  };

  const addWishStatus = async (label: string) => {
    const id = label.toLowerCase().replace(/[^a-z0-9가-힣]/g, "_").slice(0, 30) + "_" + Date.now();
    const color = STATUS_COLORS[wishStatuses.length % STATUS_COLORS.length];
    await supabase.from("wish_statuses").insert({ id, label, color, sort_order: wishStatuses.length });
    fetchData();
    return id;
  };

  const removeWish = async (id: string) => {
    await supabase.from("wish_items").delete().eq("id", id);
    setEditingWish(null); fetchData();
  };

  // 카테고리·시즌은 찜 편집 모달에서 사용자가 고른 값을 받는다
  // (예전엔 메모만 보고 추측 → 거의 항상 반팔티로 오분류됐음)
  const moveWishToCloset = async (wish: WishItem, cat: CategoryKey, season: Season[]) => {
    const price = wish.price ? (parseInt(wish.price.replace(/[^0-9]/g, ""), 10) || null) : null;
    // insert 성공을 확인한 뒤에만 찜에서 삭제 (실패 시 데이터 손실 방지)
    const { error } = await supabase.from("clothing_items").insert({
      id: `custom-${Date.now()}`, cat, name: wish.name,
      image_url: wish.image_url || null, season, tags: [],
      price, acquired_via: "new",
    });
    if (error) { alert(`옷장 추가에 실패했어요: ${error}`); return; }
    await supabase.from("wish_items").delete().eq("id", wish.id);
    setEditingWish(null);
    await fetchData();
    onMovedToCloset(cat);
  };

  const judgeWish = (wish: WishItem) => {
    if (!wish.image_url) return;
    setEditingWish(null);
    onJudge(wish.image_url);
  };

  return {
    newWish, setNewWish, linkLoading, editingWish, setEditingWish,
    addWish, addWishFromLink, saveWish, addWishStatus, removeWish, moveWishToCloset, judgeWish,
  };
}
