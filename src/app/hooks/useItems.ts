"use client";

// 옷장 아이템 추가·수정·삭제·사진 등록, 그리고 새 아이템에 대한 AI 코디 조합 생성.

import { useState, useRef } from "react";
import { CATEGORIES, SEASONS, type CategoryKey, type ClothingItem, type Season } from "@/data/closet";
import { supabase } from "@/lib/db";
import { buildStyleContext, buildTagDistribution } from "@/lib/prompts";
import type { UserProfile } from "@/types";

// profile: 내가 선언한 스타일 기준. 없으면(온보딩 전) 스타일 없이 옷장 데이터만으로 조합한다.
// styleAnalysis: 옷장 통계에서 돌린 AI 스타일 진단 결과. 돌린 적이 있으면 조합에도 같이 반영한다.
export function useItems({ fetchData, profile, styleAnalysis }: {
  fetchData: () => Promise<void>;
  profile: UserProfile | null;
  styleAnalysis?: string | null;
}) {
  const [editingItem, setEditingItem] = useState<ClothingItem | null>(null);
  const [addingItem, setAddingItem] = useState(false);
  const [generatingCombos, setGeneratingCombos] = useState(false);
  const itemImageInputRef = useRef<HTMLInputElement>(null);
  const [imageTargetId, setImageTargetId] = useState<string | null>(null);
  const [imageUploading, setImageUploading] = useState(false);

  const generateCombosForItem = async (item: ClothingItem) => {
    setGeneratingCombos(true);
    try {
      // 최신 아이템 목록을 DB에서 다시 가져옴
      const { data: freshItems } = await supabase.from("clothing_items").select("*").order("id");
      if (!freshItems) return;

      const items = freshItems as { id: string; cat: string; name: string; color?: string; brand?: string; season?: string[]; tags?: string[] }[];
      const itemList = items.filter(i => i.cat !== "accessories").map(i =>
        `${i.id}: ${i.name}${i.color ? ` (${i.color})` : ""}${i.brand ? ` [${i.brand}]` : ""} — ${CATEGORIES[i.cat as CategoryKey] || i.cat}${i.season?.length ? ` [${i.season.map(s => SEASONS[s as Season] || s).join("/")}]` : ""}${i.tags?.length ? ` #${i.tags.join(" #")}` : ""}`
      ).join("\n");

      const styleContext = buildStyleContext(profile);
      const tagDist = buildTagDistribution(items);
      // 진단 글이 길면 프롬프트를 잡아먹으니 앞부분만 쓴다.
      const analysisNote = styleAnalysis?.trim() ? styleAnalysis.trim().slice(0, 600) : "";

      const prompt = `새 아이템이 옷장에 추가됐어:
${item.id}: ${item.name}${item.color ? ` (${item.color})` : ""}${item.brand ? ` [${item.brand}]` : ""} — ${CATEGORIES[item.cat]}${item.season?.length ? ` [${item.season.map(s => SEASONS[s]).join("/")}]` : ""}

현재 옷장 전체:
${itemList}
${tagDist ? `\n옷장 태그 분포: ${tagDist}\n` : ""}${styleContext ? `\n내가 선언한 스타일 기준:\n${styleContext}\n` : ""}${analysisNote ? `\nAI 스타일 진단(옷장 통계):\n${analysisNote}\n` : ""}
이 새 아이템을 포함하는 코디 조합을 만들어줘.

규칙:
- 각 조합은 하의 1개 + 상의 여러개 + 아우터 여러개 + 신발 여러개
- 시즌별로 완전 분리 (겨울 아우터와 여름 상의 섞지 않기)
- 새 아이템의 시즌에 맞는 조합만
- 현실적으로 어울리는 조합만
${styleContext ? `- 내 스타일 축·퍼스널컬러에 맞는 조합을 먼저 뽑고, 개인 원칙에 어긋나는 조합은 빼기
- 스타일 축이 여러 개면 한 조합 안에서 섞지 말고 축마다 따로 만들기
- description에 이 조합이 어느 스타일 축인지 한 마디 넣기
` : ""}- 최대 5개 조합

JSON 배열만 반환:
[{"bottom":"id","tops":["id",...],"outers":["id",...],"shoes":["id",...],"mood":["casual"/"neat"/"cool"/"formal"],"season":["spring"/"summer"/"fall"/"winter"],"description":"한국어 조합 설명"}]`;

      const res = await fetch("/api/analyze-text", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const newCombos = JSON.parse(clean);

      if (Array.isArray(newCombos) && newCombos.length > 0) {
        const rows = newCombos.map((c: { bottom: string; tops: string[]; outers: string[]; shoes: string[]; mood: string[]; season: string[]; description: string }) => ({
          bottom: c.bottom,
          tops: c.tops || [],
          outers: c.outers || [],
          shoes: c.shoes || [],
          mood: c.mood || ["casual"],
          season: c.season || [],
          description: c.description || "",
        }));
        await supabase.from("combos").insert(rows);
        fetchData();
      }
    } catch (err) {
      console.error("Combo generation error:", err);
    } finally {
      // try 안에서 바로 return하는 경로가 있어 finally로 풀어야 한다.
      // 아니면 "생성 중" 표시가 영원히 남는다.
      setGeneratingCombos(false);
    }
  };

  const saveItem = async (item: ClothingItem) => {
    const isNew = item.id.startsWith("custom-");
    const row = { id: item.id, cat: item.cat, name: item.name, brand: item.brand || null, color: item.color || null, season: item.season || [], tags: item.tags, note: item.note || null, purchased_at: item.purchased_at || null, last_cleaned_at: item.last_cleaned_at || null, acquired_via: item.acquired_via || null, size: item.size || null, price: item.price ?? null };
    await supabase.from("clothing_items").upsert(row);
    setEditingItem(null);
    setAddingItem(false);
    fetchData();
    if (isNew && item.cat !== "accessories") {
      generateCombosForItem(item);
    }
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
    editingItem, setEditingItem, addingItem, setAddingItem, generatingCombos,
    itemImageInputRef, setImageTargetId, imageUploading,
    generateCombosForItem, saveItem, deleteItem, handleItemImageUpload,
  };
}
