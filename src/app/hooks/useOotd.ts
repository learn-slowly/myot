"use client";

// OOTD(오늘 입은 착장) 기록: 사진 올리기 → AI 분석 → 확인/수정 → 저장, 그리고 기록 편집.

import { useState, useRef } from "react";
import exifr from "exifr";
import { CATEGORIES, SEASONS, type ClothingItem } from "@/data/closet";
import { supabase } from "@/lib/db";
import { resizeImage } from "@/lib/utils";
import { buildStyleContext } from "@/lib/prompts";
import type { OotdUnknown, UserProfile } from "@/types";
const today = () => new Date().toISOString().split("T")[0];

export type OotdAnalysis = {
  items: string[];
  unknowns?: OotdUnknown[];
  feedback?: string;
  description: string;
};

const CAT_KEYS = Object.keys(CATEGORIES).join(", ");

function normalizeUnknowns(raw: unknown): OotdUnknown[] {
  if (!Array.isArray(raw)) return [];
  const out: OotdUnknown[] = [];
  for (const u of raw) {
    if (typeof u === "string" && u.trim()) out.push({ name: u.trim() });
    else if (u && typeof u === "object" && typeof (u as OotdUnknown).name === "string") {
      const o = u as OotdUnknown;
      const name = o.name.trim();
      if (name) out.push({ name, cat: o.cat, color: o.color });
    }
  }
  return out;
}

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

  const buildAnalysisPrompt = () => {
    const itemList = allItems.map(i =>
      `${i.id}: ${i.name}${i.color ? ` (${i.color})` : ''}${i.brand ? ` [${i.brand}]` : ''} — ${CATEGORIES[i.cat] || customCats[i.cat] || i.cat}${i.season?.length ? ` [${i.season.map(s => SEASONS[s]).join('/')}]` : ''}`
    ).join('\n');

    const styleContext = buildStyleContext(profile);
    const hasProfile = !!styleContext.trim();
    const wardrobeBlock = itemList
      ? `옷장 목록 (id: 이름 (색상) [브랜드] — 카테고리 [시즌]):\n${itemList}`
      : "옷장이 비어 있다. 사진에 보이는 옷을 전부 unknowns로 적어줘.";

    return `거울 셀피(OOTD) 사진을 분석해서, 아래 옷장 목록에서 착용 중인 아이템을 찾아줘.
또한 옷장에 등록되지 않은 아이템(미등록 아이템)이 있다면 그것도 식별해줘.

${wardrobeBlock}

분석 순서:
1. 사진에 보이는 착장을 부위별로 관찰해: 하의(색·핏·기장), 상의(이너까지), 아우터, 신발, 가방, 안경/모자/시계 같은 소품.
2. 각 부위마다 옷장 목록에서 후보를 찾아. 이름의 색상 단어(진청/연청/중청, 크림/화이트, 그레이/블랙 등)와 옷 종류가 사진과 일치하는지 대조해.
3. 비슷한 후보가 여럿이면 색상이 가장 정확히 일치하는 것을 골라. 색으로도 구분이 안 되면 핏(스트레이트/테이퍼드, 오버사이즈 등)으로 판단해.
4. 옷장 목록에 없는 아이템이 사진에 명확히 보인다면, 이를 '미등록 아이템(unknowns)'으로 분류해. name은 짧은 한국어 이름, cat은 카테고리 키, color는 보이는 색.
${hasProfile ? `5. 아래 사용자 스타일 기준(스타일 축, 퍼스널 컬러, 개인 원칙)에 기반해서 오늘 착장의 스타일 피드백(feedback)을 한국어 1-2문장으로 평가 및 조언해줘.` : `5. 프로필이 비어 있으므로 스타일 피드백(feedback)은 생략하거나 null로 채워줘.`}

${hasProfile ? `[사용자 스타일 기준]\n${styleContext}\n` : ""}
규칙:
- items에는 반드시 위 목록의 id만 사용해.
- 확신이 없는 아이템은 넣지 말고 빼. 틀린 매칭보다 빠뜨리는 게 낫다.
- 미등록 아이템(unknowns)은 명확히 보이는 것만 포함하고, 상하의/아우터/신발/가방/소품 중 옷장 아이템으로 매칭되지 않은 것에 대해서만 작성해.
- unknowns.cat은 다음 키 중 하나: ${CAT_KEYS}
- JSON만 반환:
{"items": ["id1", ...], "unknowns": [{"name": "흰 반팔 티셔츠", "cat": "shortTees", "color": "화이트"}], "description": "전체 룩을 한국어 1-2문장으로 사실에 기반하여 묘사", "feedback": ${hasProfile ? `"오늘 착장의 스타일 평가 및 어울림 여부 피드백 (한국어 1-2문장)"` : `null`}}`;
  };

  const analyzeOotd = async () => {
    if (!ootdImage) return;
    setOotdAnalyzing(true);
    try {
      // Sonnet 5는 고해상도 vision 지원(최대 2576px) — 비슷한 옷 구분에 디테일이 중요
      const resized = await resizeImage(ootdImage, 2000);
      const base64 = resized.split(",")[1];
      const response = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64, mediaType: "image/jpeg", prompt: buildAnalysisPrompt() }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "API error");
      const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const validItems = (parsed.items || []).filter((id: string) => allItems.some(i => i.id === id));
      setOotdResult({
        items: validItems,
        unknowns: normalizeUnknowns(parsed.unknowns),
        feedback: parsed.feedback || undefined,
        description: parsed.description || ""
      });
    } catch (err) {
      console.error("Analysis error:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setOotdResult({ items: [], description: `분석에 실패했어: ${msg}` });
    }
    setOotdAnalyzing(false);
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
          const styleContext = buildStyleContext(profile);
          const hasProfile = !!styleContext.trim();
          const prompt = hasProfile
            ? `오늘 착장 아이템 목록:\n${itemNames.join("\n")}\n\n[사용자 스타일 기준]\n${styleContext}\n\n이 조합에 대해 한국어로 2문장 이내로 코디 코멘트를 해줘. 사용자 스타일 기준에 맞는지, 잘 어울리는 포인트, 또는 개선 팁을 짧게 조언해줘. 답변만 써줘.`
            : `오늘 착장 아이템 목록:\n${itemNames.join("\n")}\n\n이 조합에 대해 한국어로 1-2문장 이내로 코디 코멘트를 해줘. 각 아이템의 조화와 매칭을 담백하고 사실적으로 요약해줘. 주관적인 스타일 평가나 임의의 코디 개선 팁은 작성하지 마. 답변만 써줘.`;

          const res = await fetch("/api/analyze-text", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt }),
          });
          if (!res.ok) throw new Error();
          return res.json();
        })(),
      ]);
      const text = commentRes.content?.map((c: { text?: string }) => c.text || "").join("") || ootdResult.description;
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
    handleImageUpload, analyzeOotd, saveOotdRecord, deleteOotdLog, saveOotdMemo, handleOotdPhotoUpload,
    beginRegisterUnknown, cancelRegisterUnknown, attachRegisteredItem,
  };
}
