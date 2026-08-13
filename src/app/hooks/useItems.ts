"use client";

// 옷장 아이템 추가·수정·삭제·사진 등록.
//
// 예전에는 새 옷을 저장할 때마다 AI 코디 조합을 만들어 DB에 쌓았다.
// 6개월간 191개가 쌓이는 동안 저장된 조합은 0개여서 걷어냈다.
// 추천은 이제 "뭐?" 탭에서 물어볼 때 그 순간의 날씨로 한 벌씩 만든다 (`useOutfit`).

import { useState, useRef } from "react";
import { type CategoryKey, type ClothingItem } from "@/data/closet";
import { supabase } from "@/lib/db";

export function useItems({ fetchData }: {
  fetchData: () => Promise<void>;
}) {
  const [editingItem, setEditingItem] = useState<ClothingItem | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [addingDraft, setAddingDraft] = useState<ClothingItem | null>(null);
  const itemImageInputRef = useRef<HTMLInputElement>(null);
  const [imageTargetId, setImageTargetId] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const startAddItem = (draft?: Partial<ClothingItem>) => {
    if (draft) {
      setAddingDraft({
        id: draft.id || `custom-${Date.now()}`,
        cat: (draft.cat as CategoryKey) || "shortTees",
        name: draft.name || "",
        brand: draft.brand,
        color: draft.color,
        season: draft.season || [],
        tags: draft.tags || [],
        note: draft.note,
      });
    } else {
      setAddingDraft(null);
    }
    setAddingItem(true);
  };

  const saveItem = async (item: ClothingItem) => {
    const row = { id: item.id, cat: item.cat, name: item.name, brand: item.brand || null, color: item.color || null, season: item.season || [], tags: item.tags, note: item.note || null, purchased_at: item.purchased_at || null, last_cleaned_at: item.last_cleaned_at || null, acquired_via: item.acquired_via || null, size: item.size || null, price: item.price ?? null };
    await supabase.from("clothing_items").upsert(row);
    setEditingItem(null);
    setAddingItem(false);
    setAddingDraft(null);
    await fetchData();
  };

  const deleteItem = async (id: string) => {
    await supabase.from("clothing_items").delete().eq("id", id);
    setEditingItem(null);
    fetchData();
  };

  const handleItemImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !imageTargetId) return;
    setImageUploading(true);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: base64 }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await supabase.from("clothing_items").update({ image_url: data.url }).eq("id", imageTargetId);
      fetchData();
    } catch (err) {
      console.error("Upload error:", err);
      alert("사진 업로드에 실패했어요.");
    }
    setImageTargetId(null);
    setImageUploading(false);
    e.target.value = "";
  };

  return {
    editingItem, setEditingItem, addingItem, setAddingItem, addingDraft, setAddingDraft,
    startAddItem,
    itemImageInputRef, setImageTargetId, imageUploading,
    saveItem, deleteItem, handleItemImageUpload,
  };
}
