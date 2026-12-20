"use client";

// OOTD(오늘 입은 착장) 기록: 사진 올리기 → AI 분석 → 확인/수정 → 저장, 그리고 기록 편집.

import { useState, useRef } from "react";
import exifr from "exifr";
import { CATEGORIES, type ClothingItem } from "@/data/closet";
import { supabase } from "@/lib/db";
import { resizeImage } from "@/lib/utils";
import { buildStyleContext } from "@/lib/prompts";
import {
  buildCandidatePrompt, buildCommentPrompt, buildMatchPrompt, parseAiJson, parseMatch, parseParts, pickImageCandidates,
  type OotdMatch,
} from "@/lib/ootd";
import type { OotdUncertain, OotdUnknown, UserProfile } from "@/types";

const today = () => new Date().toISOString().split("T")[0];

export type OotdAnalysis = {
  items: string[];
  uncertain?: OotdUncertain[];
  unknowns?: OotdUnknown[];
  feedback?: string;
  description: string;
};

async function postJson(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
  return data;
}

// 긴 변 2000px — 비슷한 옷은 단추·무늬·소재감으로 갈리므로 압축을 약하게 둔다
const toAnalysisImage = async (dataUrl: string) => (await resizeImage(dataUrl, 2000, 0.85)).split(",")[1];

export function useOotd({ allItems, customCats, getItem, fetchData, profile }: {
  allItems: ClothingItem[];
  customCats: Record<string, string>;
  getItem: (id: string) => ClothingItem | undefined;
  fetchData: () => Promise<void>;
  profile: UserProfile | null;
}) {
  const [ootdImage, setOotdImage] = useState<string | null>(null);
  const [ootdAnalyzing, setOotdAnalyzing] = useState(false);
  const [ootdResult, setOotdResult] = useState<OotdAnalysis | null>(null);
  const [ootdStatsView, setOotdStatsView] = useState(false);
  const [ootdAddPicker, setOotdAddPicker] = useState(false);
  const [ootdSearchQuery, setOotdSearchQuery] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ootdPhotoInputRef = useRef<HTMLInputElement>(null);
  const [ootdPhotoTargetId, setOotdPhotoTargetId] = useState<string | null>(null);
  const [ootdPhotoUploading, setOotdPhotoUploading] = useState<string | null>(null);
  const [ootdSaving, setOotdSaving] = useState(false);
  const [ootdMemo, setOotdMemo] = useState("");
  const [ootdDate, setOotdDate] = useState(today);
  const [editingMemoId, setEditingMemoId] = useState<string | null>(null);
  const [editingMemoText, setEditingMemoText] = useState("");
  const [pendingUnknown, setPendingUnknown] = useState<OotdUnknown | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // 사진의 EXIF 촬영 날짜를 읽어 기록 날짜에 자동 반영 — 과거 OOTD 소급 기록용.
    // 메타데이터가 없으면 오늘 날짜 유지. 저장 전 날짜 입력칸에서 확인·수정 가능.
    exifr.parse(file, ["DateTimeOriginal", "CreateDate"]).then((exif) => {
      const taken: unknown = exif?.DateTimeOriginal || exif?.CreateDate;
      if (taken instanceof Date && !isNaN(taken.getTime())) {
        const y = taken.getFullYear();
        const m = String(taken.getMonth() + 1).padStart(2, "0");
        const d = String(taken.getDate()).padStart(2, "0");
        setOotdDate(`${y}-${m}-${d}`);
      } else {
        setOotdDate(today());
      }
    }).catch(() => setOotdDate(today()));
    const reader = new FileReader();
    reader.onload = () => { setOotdImage(reader.result as string); setOotdResult(null); setOotdAddPicker(false); };
    reader.readAsDataURL(file);
  };

  const analyzeOotd = async () => {
    if (!ootdImage) return;
    setOotdAnalyzing(true);
    try {
      const image = await toAnalysisImage(ootdImage);

      // 1단계: 글자 목록으로 부위별 후보만 추린다
      const first = await postJson("/api/analyze", {
        image, mediaType: "image/jpeg", prompt: buildCandidatePrompt(allItems, customCats),
      });
      const parts = parseParts(parseAiJson(first), new Set(allItems.map(i => i.id)));
      if (!parts.length) throw new Error("사진에서 옷을 찾지 못했어요");

      // 2단계: 후보들의 옷장 사진과 나란히 비교해 확정한다
      let match: OotdMatch;
      try {
        const second = await postJson("/api/ootd-match", {
          image,
          prompt: buildMatchPrompt(parts, getItem, customCats, buildStyleContext(profile)),
          candidates: pickImageCandidates(parts, getItem).map(id => ({ id, imageUrl: getItem(id)?.image_url })),
        });
        match = parseMatch(parseAiJson(second), parts);
      } catch (err) {
        // 비교에 실패해도 추린 후보는 살려서 직접 고를 수 있게 한다
        console.error("OOTD match error:", err);
        match = { ...parseMatch({}, parts), description: "사진 비교에 실패해서 후보만 추렸어. 아래에서 직접 골라줘." };
      }
      setOotdResult(match);
    } catch (err) {
      console.error("Analysis error:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setOotdResult({ items: [], description: `분석에 실패했어: ${msg}` });
    }
    setOotdAnalyzing(false);
  };

  // 애매했던 부위를 사용자가 정한다. itemId가 null이면 "이 중에 없음"
  const resolveUncertain = (index: number, itemId: string | null) => {
    setOotdResult(prev => {
      if (!prev) return prev;
      const items = itemId && !prev.items.includes(itemId) ? [...prev.items, itemId] : prev.items;
      return { ...prev, items, uncertain: (prev.uncertain || []).filter((_, i) => i !== index) };
    });
  };

  const beginRegisterUnknown = (unknown: OotdUnknown) => setPendingUnknown(unknown);
  const cancelRegisterUnknown = () => setPendingUnknown(null);

  const attachRegisteredItem = (item: ClothingItem) => {
    if (!pendingUnknown) return;
    setOotdResult(prev => {
      if (!prev) return prev;
      const already = prev.items.includes(item.id);
      return {
        ...prev,
        items: already ? prev.items : [...prev.items, item.id],
        unknowns: (prev.unknowns || []).filter(u => u.name !== pendingUnknown.name),
      };
    });
    setPendingUnknown(null);
  };

  // 저장 후 입력칸을 비우고 기록 목록으로 돌아간다
  const resetOotdForm = () => {
    setOotdImage(null); setOotdResult(null); setOotdMemo(""); setOotdDate(today()); setOotdStatsView(true); setPendingUnknown(null);
  };

  const saveOotdRecord = async () => {
    if (!ootdResult || ootdResult.items.length === 0) return;
    setOotdSaving(true);
    try {
      const [imageUrl, commentRes] = await Promise.all([
        (async () => {
          if (!ootdImage) return undefined;
          try {
            const resized = await resizeImage(ootdImage, 800);
            const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: resized }) });
            const data = await res.json();
            if (res.ok) return data.url as string;
          } catch {} return undefined;
        })(),
        (async () => {
          const itemNames = ootdResult.items.map(id => {
            const item = getItem(id);
            return item ? `${item.name}${item.color ? ` (${item.color})` : ""} — ${CATEGORIES[item.cat]}` : id;
          });
          const prompt = buildCommentPrompt(itemNames, buildStyleContext(profile), !!ootdImage);
          // 사진이 있으면 사진을 보고 쓴다. 이름만 보고 쓰면 안 보이는 안쪽 옷까지 색 조합으로 따진다
          try {
            return ootdImage
              ? await postJson("/api/analyze", { image: await toAnalysisImage(ootdImage), mediaType: "image/jpeg", prompt })
              : await postJson("/api/analyze-text", { prompt });
          } catch { return null; } // 코멘트가 실패해도 사진과 기록은 남긴다
        })(),
      ]);
      const text = commentRes?.content?.map((c: { text?: string }) => c.text || "").join("") || ootdResult.description;
      await supabase.from("ootd_logs").insert({ date: ootdDate, items: ootdResult.items, description: text, image_url: imageUrl, memo: ootdMemo.trim() || null });
      resetOotdForm();
      fetchData();
    } catch {
      // AI 코멘트나 사진 업로드가 실패해도 기록 자체는 남긴다
      await supabase.from("ootd_logs").insert({ date: ootdDate, items: ootdResult.items, description: ootdResult.description, memo: ootdMemo.trim() || null });
      resetOotdForm();
      fetchData();
    }
    setOotdSaving(false);
  };

  const deleteOotdLog = async (id: string) => {
    await supabase.from("ootd_logs").delete().eq("id", id);
    fetchData();
  };

  const saveOotdMemo = async (id: string, memo: string) => {
    await supabase.from("ootd_logs").update({ memo: memo.trim() || null }).eq("id", id);
    setEditingMemoId(null);
    fetchData();
  };

  const handleOotdPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = ootdPhotoTargetId;
    if (!file || !targetId) return;
    setOotdPhotoUploading(targetId);
    try {
      const reader = new FileReader();
      const base64 = await new Promise<string>((resolve) => {
        reader.onload = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });
      const resized = await resizeImage(base64, 800);
      const res = await fetch("/api/upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ image: resized }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      await supabase.from("ootd_logs").update({ image_url: data.url }).eq("id", targetId);
      fetchData();
    } catch (err) {
      console.error("Upload error:", err);
      alert("사진 업로드에 실패했어요.");
    }
    setOotdPhotoTargetId(null);
    setOotdPhotoUploading(null);
    e.target.value = "";
  };

  return {
    ootdImage, setOotdImage, ootdAnalyzing, ootdResult, setOotdResult,
    ootdStatsView, setOotdStatsView, ootdAddPicker, setOotdAddPicker, ootdSearchQuery, setOotdSearchQuery,
    fileInputRef, ootdPhotoInputRef, setOotdPhotoTargetId, ootdPhotoUploading,
    ootdSaving, ootdMemo, setOotdMemo, ootdDate, setOotdDate,
    editingMemoId, setEditingMemoId, editingMemoText, setEditingMemoText,
    pendingUnknown,
    handleImageUpload, analyzeOotd, resolveUncertain, saveOotdRecord, deleteOotdLog, saveOotdMemo, handleOotdPhotoUpload,
    beginRegisterUnknown, cancelRegisterUnknown, attachRegisteredItem,
  };
}
