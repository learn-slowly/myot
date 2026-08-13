"use client";

// 살/말: 사진 한 장에 대한 구매 판단, 그리고 찜 여러 개를 한꺼번에 비교하는 가성비 판정.
// 쇼핑 중에는 상품 링크를 붙여넣거나 스크린샷을 올리면 바로 판단한다.

import { useState, useRef, useEffect, useCallback } from "react";
import type { ClothingItem, WishItem } from "@/data/closet";
import { resizeImage } from "@/lib/utils";
import { buildStyleContext, buildWardrobeSummary } from "@/lib/prompts";
import type { CompareCandidate, CompareResult, UserProfile } from "@/types";

const MAX_COMPARE = 5;

export type BuyMeta = { name?: string; price?: string; link?: string };

export function useBuyOrNot({ allItems, wishlist, view, profile }: {
  allItems: ClothingItem[];
  wishlist: WishItem[];
  view: string;
  profile: UserProfile | null;
}) {
  const [buyImage, setBuyImage] = useState<string | null>(null);
  const [buyAnalyzing, setBuyAnalyzing] = useState(false);
  const [buyResult, setBuyResult] = useState<{ verdict: string; emoji: string; analysis: string; itemName: string } | null>(null);
  const buyFileRef = useRef<HTMLInputElement>(null);
  const [buyUrl, setBuyUrl] = useState("");
  const [buyUrlLoading, setBuyUrlLoading] = useState(false);
  const [buyUrlError, setBuyUrlError] = useState<string | null>(null);
  const [buyMeta, setBuyMeta] = useState<BuyMeta | null>(null);

  const [compareMode, setCompareMode] = useState(false);
  const [compareSelection, setCompareSelection] = useState<Set<string>>(new Set());
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareResult | null>(null);
  const [compareItems, setCompareItems] = useState<WishItem[]>([]);
  const [compareError, setCompareError] = useState<string | null>(null);
  const compareAbortRef = useRef<AbortController | null>(null);

  // 찜 탭을 벗어나면 비교 모드/선택 초기화
  useEffect(() => {
    if (view !== "wishlist" && compareMode) {
      setCompareMode(false);
      setCompareSelection(new Set());
    }
  }, [view, compareMode]);

  const analyzeBuyOrNot = useCallback(async (override?: { image?: string; meta?: BuyMeta | null }) => {
    const image = override?.image ?? buyImage;
    const meta = override?.meta !== undefined ? override.meta : buyMeta;
    if (!image) return;
    if (override?.image) setBuyImage(override.image);
    if (override?.meta !== undefined) setBuyMeta(override.meta);
    setBuyAnalyzing(true);
    setBuyResult(null);
    try {
      // 업로드 사진(dataURL)은 클라이언트 리사이즈, 링크로 담은 외부/blob URL은
      // 서버가 fetch (CORS·canvas taint 회피)
      const isDataUrl = image.startsWith("data:");
      const imgPayload = isDataUrl
        ? { image: (await resizeImage(image, 1024)).split(",")[1], mediaType: "image/jpeg" }
        : { imageUrl: image };

      const wardrobeSummary = buildWardrobeSummary(allItems);
      // 프로필이 없으면 스타일 기준 없이 옷장 데이터만으로 판단하게 둔다
      const styleContext = buildStyleContext(profile);
      const productLine = meta?.name
        ? `\n상품 정보: ${meta.name}${meta.price ? ` / ${meta.price}` : ""}${meta.link ? `\n링크: ${meta.link}` : ""}\n`
        : "";

      const prompt = `사진 속 옷에 대해 "살까 말까" 판단을 해줘.

현재 옷장:
${wardrobeSummary}
${productLine}
${styleContext ? styleContext + "\n" : ""}
분석해줄 것:
1. 중복 체크: 옷장에 비슷한 아이템이 있는지
2. 활용도: 이 아이템이 있으면 기존 옷들과 새 조합이 몇 개나 가능한지
3. 스타일 적합성: 내 스타일 축에 맞는지
4. 색상 조화: 내 옷장 컬러 팔레트와 어울리는지

답변 형식 (JSON만):
{"verdict": "살" 또는 "고민" 또는 "말", "itemName": "사진 속 아이템 이름 (예: 네이비 치노 팬츠)", "analysis": "한국어로 4-5문장 분석. 각 항목(중복/활용도/스타일/색상)을 자연스럽게 포함해서."}`;

      const response = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...imgPayload, prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      const emojiMap: Record<string, string> = { "살": "🟢", "고민": "🟡", "말": "🔴" };
      setBuyResult({ verdict: parsed.verdict, emoji: emojiMap[parsed.verdict] || "🟡", analysis: parsed.analysis, itemName: parsed.itemName || meta?.name || "분석 아이템" });
    } catch (err) {
      console.error("Buy analysis error:", err);
      const msg = err instanceof Error ? err.message : String(err);
      setBuyResult({ verdict: "오류", emoji: "⚠️", analysis: `분석에 실패했어: ${msg}`, itemName: "" });
    }
    setBuyAnalyzing(false);
  }, [buyImage, buyMeta, allItems, profile]);

  const analyzeFromUrl = useCallback(async (url: string) => {
    const trimmed = url.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    setBuyUrl(trimmed);
    setBuyUrlLoading(true);
    setBuyUrlError(null);
    setBuyResult(null);
    try {
      const res = await fetch("/api/parse-link", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ url: trimmed }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "링크를 읽지 못했어요");
      const meta: BuyMeta = { name: data.name, price: data.price, link: data.link || trimmed };
      setBuyMeta(meta);
      if (!data.image_url) {
        setBuyImage(null);
        setBuyUrlError("상품 사진은 못 찾았어. 스크린샷을 올리면 이름·가격은 이 링크 기준으로 판단해.");
        return;
      }
      setBuyImage(data.image_url);
      await analyzeBuyOrNot({ image: data.image_url, meta });
    } catch (err) {
      setBuyUrlError(err instanceof Error ? err.message : String(err));
    } finally {
      setBuyUrlLoading(false);
    }
  }, [analyzeBuyOrNot]);

  const resetBuy = () => {
    setBuyImage(null);
    setBuyResult(null);
    setBuyMeta(null);
    setBuyUrl("");
    setBuyUrlError(null);
  };

  // 찜에서 사진이 있는 항목을 살/말 탭으로 넘길 때 사용
  const showInBuyOrNot = (imageUrl: string) => {
    // URL을 그대로 넘김 — 표시는 <img>, 분석 시엔 서버가 fetch (외부 쇼핑몰 이미지 CORS 회피)
    setBuyImage(imageUrl);
    setBuyResult(null);
    setBuyMeta(null);
    setBuyUrlError(null);
  };

  const enterCompareMode = (seedId?: string) => {
    setCompareMode(true);
    setCompareSelection(seedId ? new Set([seedId]) : new Set());
  };
  const cancelCompare = () => {
    setCompareMode(false);
    setCompareSelection(new Set());
  };
  const toggleCompareSelect = (id: string) => {
    setCompareSelection(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else { if (next.size >= MAX_COMPARE) return prev; next.add(id); }
      return next;
    });
  };
  const closeCompareResult = () => {
    // 로딩 중이면 진행 중인 /api/compare 요청 취소
    compareAbortRef.current?.abort();
    compareAbortRef.current = null;
    setCompareLoading(false);
    setCompareResult(null);
    setCompareError(null);
    setCompareItems([]);
  };

  // 실제 비교 실행부 — 선택분(runCompare)·재시도(retryCompare) 공용
  const executeCompare = async (items: WishItem[]) => {
    if (items.length < 2) return;
    // 이전 요청이 남아 있으면 취소하고 새 컨트롤러로 교체
    compareAbortRef.current?.abort();
    const ac = new AbortController();
    compareAbortRef.current = ac;
    setCompareItems(items);
    setCompareMode(false);
    setCompareSelection(new Set());
    setCompareResult(null);
    setCompareError(null);
    setCompareLoading(true);
    try {
      const candidates: CompareCandidate[] = items.map(w => ({
        name: w.name,
        price: w.price,
        note: w.note || undefined,
        imageUrl: w.image_url,
      }));
      const instruction = `아래 후보들은 내가 살까 고민 중인 옷이야. 각각을 내 옷장과 스타일 기준으로 "살까/말까" 판정해줘.

현재 옷장:
${buildWardrobeSummary(allItems)}

${buildStyleContext(profile) ? buildStyleContext(profile) + "\n" : ""}
각 후보마다 중복(비슷한 게 이미 있나)·활용도(새 조합이 얼마나 늘어나나)·스타일/색 적합·가격을 따져 "살" / "고민" / "말" 중 하나로 판정하고 한 줄 이유를 써. 그다음 이 후보들 중 그래도 하나만 산다면 뭐가 제일 나은지 topPick으로 골라(살/고민 중에서. 전부 말이면 빈 문자열 ""). name은 내가 준 후보 이름을 그대로 써.

답변 형식 (JSON만, 다른 말 없이):
{"items": [{"name": "후보 이름", "verdict": "살" 또는 "고민" 또는 "말", "reason": "한 줄 이유"}], "topPick": "하나만 산다면 그 이름 (없으면 "")", "summary": "종합 한마디 (한국어 1-2문장)"}`;

      const res = await fetch("/api/compare", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ candidates, instruction }),
        signal: ac.signal,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `요청 실패 (${res.status})`);
      const text = data.content?.map((c: { text?: string }) => c.text || "").join("") || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean) as CompareResult;
      setCompareResult(parsed);
    } catch (err) {
      // 사용자가 로딩 중 모달을 닫아 abort된 경우는 조용히 종료 (closeCompareResult가 정리함)
      if (ac.signal.aborted) return;
      console.error("Compare error:", err);
      setCompareError(err instanceof Error ? err.message : String(err));
    } finally {
      if (!ac.signal.aborted) setCompareLoading(false);
      if (compareAbortRef.current === ac) compareAbortRef.current = null;
    }
  };
  const runCompare = () => {
    executeCompare(wishlist.filter(w => compareSelection.has(w.id)));
  };
  const retryCompare = () => {
    if (compareItems.length >= 2) executeCompare(compareItems);
  };

  return {
    buyImage, setBuyImage, buyAnalyzing, buyResult, setBuyResult, buyFileRef,
    buyUrl, setBuyUrl, buyUrlLoading, buyUrlError, buyMeta,
    analyzeBuyOrNot, analyzeFromUrl, showInBuyOrNot, resetBuy,
    compareMode, compareSelection, compareLoading, compareResult, compareItems, compareError,
    enterCompareMode, cancelCompare, toggleCompareSelect, runCompare, retryCompare, closeCompareResult,
  };
}
