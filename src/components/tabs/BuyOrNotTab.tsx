"use client";

import type { ClipboardEventHandler } from "react";
import { supabase } from "@/lib/db";
import { extractHttpUrl } from "@/lib/utils";
import type { App } from "@/app/useAppState";
import { Markdown } from "@/components/Markdown";

export function BuyOrNotTab({ app }: { app: App }) {
  const {
    buyImage, setBuyImage, buyResult, setBuyResult, buyAnalyzing, buyFileRef,
    buyUrl, setBuyUrl, buyUrlLoading, buyUrlError, buyMeta,
    analyzeBuyOrNot, analyzeFromUrl, resetBuy, setView, fetchData,
  } = app;

  const submitUrl = () => {
    const url = extractHttpUrl(buyUrl) || buyUrl.trim();
    if (!url || buyUrlLoading) return;
    analyzeFromUrl(url);
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const url = extractHttpUrl(text);
      if (url) { setBuyUrl(url); analyzeFromUrl(url); return; }
    } catch { /* 권한 없으면 입력칸에 직접 */ }
  };

  const onPaste: ClipboardEventHandler<HTMLDivElement> = (e) => {
    const imgItem = [...e.clipboardData.items].find(i => i.type.startsWith("image/"));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (!file) return;
      e.preventDefault();
      const reader = new FileReader();
      reader.onload = () => { setBuyImage(reader.result as string); setBuyResult(null); };
      reader.readAsDataURL(file);
      return;
    }
    const url = extractHttpUrl(e.clipboardData.getData("text"));
    if (url) {
      e.preventDefault();
      setBuyUrl(url);
      analyzeFromUrl(url);
    }
  };

  const isUrl = !!extractHttpUrl(buyUrl.trim()) || /^https?:\/\//i.test(buyUrl.trim());

  return (
    <div onPaste={onPaste}>
      <div style={{ fontSize: 12, color: "#888", marginBottom: 16, lineHeight: 1.5 }}>
        쇼핑 중에 상품 링크를 붙여넣거나 스크린샷을 올려봐. 옷장 기준으로 살지 말지 바로 봐줄게.
      </div>
      <input ref={buyFileRef} type="file" accept="image/*" onChange={(e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => { setBuyImage(reader.result as string); setBuyResult(null); };
        reader.readAsDataURL(file);
      }} style={{ display: "none" }} />

      {!buyImage && !buyAnalyzing && !buyResult && (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
            <input
              value={buyUrl}
              onChange={e => setBuyUrl(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") submitUrl(); }}
              placeholder="상품 링크 붙여넣기"
              inputMode="url"
              autoCapitalize="off"
              autoCorrect="off"
              style={{ flex: 1, padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${isUrl ? "rgba(107,45,62,0.4)" : "rgba(0,0,0,0.1)"}`, fontSize: 13, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none" }}
            />
            <button onClick={submitUrl} disabled={buyUrlLoading || !buyUrl.trim()} style={{ padding: "10px 14px", borderRadius: 10, border: "none", background: isUrl ? "#6B2D3E" : "#2A2A2A", color: "#F5F0E1", cursor: buyUrlLoading || !buyUrl.trim() ? "default" : "pointer", fontSize: 13, fontWeight: 500, fontFamily: "inherit", whiteSpace: "nowrap" }}>{buyUrlLoading ? "읽는 중..." : "판단"}</button>
          </div>
          <button onClick={pasteFromClipboard} style={{ width: "100%", marginBottom: 12, padding: 10, borderRadius: 10, border: "1.5px dashed rgba(0,0,0,0.12)", background: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: 12, color: "#888" }}>클립보드에서 링크 붙여넣기</button>
          {buyUrlError && <div style={{ fontSize: 12, color: "#E85D5D", marginBottom: 12, lineHeight: 1.45 }}>{buyUrlError}</div>}
          {buyMeta?.name && !buyImage && (
            <div style={{ fontSize: 12, color: "#555", marginBottom: 12 }}>{buyMeta.name}{buyMeta.price ? ` · ${buyMeta.price}` : ""}</div>
          )}

          <button onClick={() => buyFileRef.current?.click()} style={{ width: "100%", padding: "40px 20px", borderRadius: 16, border: "2px dashed rgba(107,45,62,0.2)", background: "rgba(107,45,62,0.03)", cursor: "pointer", fontFamily: "inherit", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 32 }}>🤔</span>
            <span style={{ fontSize: 14, fontWeight: 500, color: "#6B2D3E" }}>사진·스크린샷으로</span>
            <span style={{ fontSize: 11, color: "#888" }}>쇼핑몰 화면을 찍어서 올려도 돼</span>
          </button>
        </>
      )}

      {buyUrlLoading && !buyAnalyzing && (
        <div style={{ textAlign: "center", padding: 28, color: "#888", fontSize: 13 }}>상품 페이지 읽는 중...</div>
      )}

      {buyImage && !buyResult && !buyAnalyzing && (
        <div>
          <div style={{ borderRadius: 16, overflow: "hidden", marginBottom: 12, maxHeight: 400, display: "flex", justifyContent: "center", background: "#000" }}>
            <img src={buyImage} style={{ maxWidth: "100%", maxHeight: 400, objectFit: "contain" }} alt="Buy?" />
          </div>
          {buyMeta?.name && <div style={{ fontSize: 12, color: "#555", marginBottom: 10 }}>{buyMeta.name}{buyMeta.price ? ` · ${buyMeta.price}` : ""}</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={resetBuy} style={{ flex: 1, padding: 12, borderRadius: 12, border: "1.5px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 13, fontFamily: "inherit", color: "#888" }}>다시 선택</button>
            <button onClick={() => analyzeBuyOrNot()} style={{ flex: 2, padding: 12, borderRadius: 12, border: "none", background: "#2A2A2A", color: "#F5F0E1", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>AI 분석하기</button>
          </div>
        </div>
      )}

      {buyAnalyzing && (
        <div style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 24, marginBottom: 8 }}>🤔</div>
          <div style={{ fontSize: 13, color: "#888" }}>옷장이랑 비교하는 중...</div>
        </div>
      )}

      {buyResult && (
        <div>
          {buyImage && (
            <div style={{ borderRadius: 16, overflow: "hidden", marginBottom: 12, maxHeight: 300, display: "flex", justifyContent: "center", background: "#000" }}>
              <img src={buyImage} style={{ maxWidth: "100%", maxHeight: 300, objectFit: "contain" }} alt="Buy?" />
            </div>
          )}
          <div style={{ background: "rgba(255,255,255,0.7)", borderRadius: 14, padding: 20, marginBottom: 12, border: "1px solid rgba(0,0,0,0.06)", textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 8 }}>{buyResult.emoji}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: "#2A2A2A", marginBottom: 16 }}>{buyResult.verdict}</div>
            <div style={{ fontSize: 13, color: "#555", textAlign: "left" }}><Markdown text={buyResult.analysis} /></div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={resetBuy} style={{ flex: 1, padding: 12, borderRadius: 12, border: "1.5px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 13, fontFamily: "inherit", color: "#888" }}>다른 옷 분석</button>
            {(buyResult.verdict === "살" || buyResult.verdict === "고민") && (
              <button onClick={async () => {
                const imageUrl = buyImage && /^https?:\/\//i.test(buyImage) ? buyImage : null;
                await supabase.from("wish_items").insert({
                  name: buyResult.itemName || buyMeta?.name || "살/말 분석 아이템",
                  status: buyResult.verdict === "살" ? "confirmed" : "watch",
                  note: buyResult.analysis.slice(0, 100),
                  image_url: imageUrl,
                  link: buyMeta?.link || null,
                });
                resetBuy(); setView("wishlist"); fetchData();
              }} style={{ flex: 1, padding: 12, borderRadius: 12, border: "none", background: "#6B2D3E", color: "#fff", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>찜 목록에 추가</button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
