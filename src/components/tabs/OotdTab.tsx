"use client";

import { useState } from "react";
import { CATEGORIES } from "@/data/closet";
import type { App } from "@/app/useAppState";
import { ColorDot } from "@/components/ColorDot";
import { ItemCard } from "@/components/ItemCard";
import { Pill } from "@/components/Pill";
import { PushToggle } from "@/components/PushToggle";

// 착장에서 자주 놓치는 소품·가방 카테고리 (한 장 셀피로는 작게 보임)
const MISS_CATS = ["bags", "accessories", "hats", "scarves"];

export function OotdTab({ app }: { app: App }) {
  const {
    ootdLogs, clothingItems, getItem, itemLabel, allItems, customCats, wearData,
    ootdStatsView, setOotdStatsView,
    ootdPhotoInputRef, handleOotdPhotoUpload, setOotdPhotoTargetId, ootdPhotoUploading,
    deleteOotdLog, editingMemoId, setEditingMemoId, editingMemoText, setEditingMemoText, saveOotdMemo,
    fileInputRef, handleImageUpload,
    ootdImage, setOotdImage, ootdResult, setOotdResult, analyzeOotd, resolveUncertain, ootdAnalyzing,
    ootdAddPicker, setOotdAddPicker, ootdSearchQuery, setOotdSearchQuery,
    ootdDate, setOotdDate, ootdMemo, setOotdMemo, saveOotdRecord, ootdSaving,
    registerUnknown, pendingUnknown,
  } = app;
  const [pickerCat, setPickerCat] = useState<string>("all");

  const counts: Record<string, number> = {};
  ootdLogs.forEach(log => { log.items.forEach(id => { counts[id] = (counts[id] || 0) + 1; }); });
  const topWorn = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const worn = new Set(ootdLogs.flatMap(l => l.items));
  const unworn = clothingItems.filter(i => !worn.has(i.id));

  if (ootdStatsView && ootdLogs.length > 0) {
    return (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: "#2A2A2A" }}>착용 기록 ({ootdLogs.length}회)</div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <PushToggle />
            <button onClick={() => setOotdStatsView(false)} style={{ fontSize: 12, color: "#6B2D3E", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 500 }}>+ 새 OOTD</button>
          </div>
        </div>

        {topWorn.length > 0 && <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#C4952B", marginBottom: 8 }}>자주 입는 옷 TOP 5</div>
          {topWorn.map(([id, count]) => {
            const item = getItem(id);
            if (!item) return null;
            return (
              <div key={id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", marginBottom: 4, background: "rgba(255,255,255,0.7)", borderRadius: 10, border: "1px solid rgba(0,0,0,0.06)" }}>
                {item.color && <ColorDot color={item.color} size={14} />}
                <span style={{ flex: 1, fontSize: 13, color: "#2A2A2A" }}>{item.name}</span>
                <span style={{ fontSize: 12, fontWeight: 600, color: "#C4952B" }}>{count}회</span>
              </div>
            );
          })}
        </div>}

        {unworn.length > 0 && <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: "#E85D5D", marginBottom: 8 }}>아직 안 입은 옷 ({unworn.length})</div>
          {unworn.slice(0, 8).map(item => (
            <div key={item.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", marginBottom: 4, background: "rgba(232,93,93,0.04)", borderRadius: 10, border: "1px solid rgba(232,93,93,0.1)" }}>
              {item.color && <ColorDot color={item.color} size={14} />}
              <span style={{ flex: 1, fontSize: 13, color: "#2A2A2A" }}>{item.name}</span>
              <span style={{ fontSize: 10, color: "#E85D5D" }}>미착용</span>
            </div>
          ))}
          {unworn.length > 8 && <div style={{ fontSize: 11, color: "#888", textAlign: "center", marginTop: 4 }}>+{unworn.length - 8}개 더</div>}
        </div>}

        <div style={{ fontSize: 12, fontWeight: 600, color: "#2A2A2A", marginBottom: 8 }}>최근 기록</div>
        <input ref={ootdPhotoInputRef} type="file" accept="image/*" onChange={handleOotdPhotoUpload} style={{ display: "none" }} />
        {ootdLogs.map(log => (
          <div key={log.id} style={{ background: "rgba(255,255,255,0.7)", borderRadius: 12, padding: "12px 16px", marginBottom: 8, border: "1px solid rgba(0,0,0,0.06)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "#6B2D3E" }}>{log.date}</span>
              <button onClick={() => deleteOotdLog(log.id)} style={{ border: "none", background: "transparent", color: "#CCC", cursor: "pointer", fontSize: 14 }}>✕</button>
            </div>
            {log.image_url ? (
              <div style={{ borderRadius: 10, overflow: "hidden", marginBottom: 8, aspectRatio: "4 / 5", background: "rgba(0,0,0,0.04)" }}>
                <img src={log.image_url} alt={`OOTD ${log.date}`} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
              </div>
            ) : (
              <button onClick={() => { setOotdPhotoTargetId(log.id); ootdPhotoInputRef.current?.click(); }} disabled={ootdPhotoUploading === log.id} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, border: "1px dashed rgba(0,0,0,0.12)", background: "transparent", color: "#aaa", cursor: "pointer", fontFamily: "inherit", marginBottom: 8 }}>
                {ootdPhotoUploading === log.id ? "업로드 중..." : "+ 사진"}
              </button>
            )}
            <div style={{ fontSize: 12, color: "#555", marginBottom: 6, lineHeight: 1.5 }}>{log.description}</div>
            {editingMemoId === log.id ? (
              <div style={{ marginBottom: 6 }}>
                <textarea value={editingMemoText} onChange={e => setEditingMemoText(e.target.value)} rows={2} autoFocus style={{ width: "100%", padding: "6px 10px", borderRadius: 8, border: "1.5px solid rgba(107,45,62,0.2)", fontSize: 11, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none", boxSizing: "border-box", resize: "vertical" }} />
                <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                  <button onClick={() => saveOotdMemo(log.id, editingMemoText)} style={{ fontSize: 11, padding: "4px 12px", borderRadius: 6, border: "none", background: "#6B2D3E", color: "#fff", cursor: "pointer", fontFamily: "inherit" }}>저장</button>
                  <button onClick={() => setEditingMemoId(null)} style={{ fontSize: 11, padding: "4px 12px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.1)", background: "transparent", color: "#888", cursor: "pointer", fontFamily: "inherit" }}>취소</button>
                </div>
              </div>
            ) : log.memo ? (
              <div onClick={() => { setEditingMemoId(log.id); setEditingMemoText(log.memo || ""); }} style={{ fontSize: 11, color: "#888", marginBottom: 6, fontStyle: "italic", lineHeight: 1.5, cursor: "pointer" }}>{log.memo}</div>
            ) : (
              <button onClick={() => { setEditingMemoId(log.id); setEditingMemoText(""); }} style={{ fontSize: 11, padding: "3px 8px", borderRadius: 6, border: "1px dashed rgba(0,0,0,0.12)", background: "transparent", color: "#aaa", cursor: "pointer", fontFamily: "inherit", marginBottom: 6 }}>+ 메모</button>
            )}
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {log.items.map(id => { const item = getItem(id); if (!item) return null; return <span key={id} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 16, background: "rgba(0,0,0,0.06)", color: "#555" }}>{itemLabel(item)}</span>; })}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <PushToggle />
        {ootdLogs.length > 0 && <button onClick={() => setOotdStatsView(true)} style={{ fontSize: 12, color: "#6B2D3E", background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit", fontWeight: 500 }}>기록 보기 ({ootdLogs.length}) →</button>}
      </div>
      <input ref={fileInputRef} type="file" accept="image/*" onChange={handleImageUpload} style={{ display: "none" }} />
      {!ootdImage && !ootdResult && (
        <>
          <button onClick={() => fileInputRef.current?.click()} style={{ width: "100%", padding: "40px 20px", borderRadius: 16, border: "2px dashed rgba(107,45,62,0.2)", background: "rgba(107,45,62,0.03)", cursor: "pointer", fontFamily: "inherit", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 32 }}>📸</span>
            <span style={{ fontSize: 14, fontWeight: 500, color: "#6B2D3E" }}>오늘의 OOTD 올리기</span>
            <span style={{ fontSize: 11, color: "#888" }}>사진을 올리면 AI가 착장을 분석해줘</span>
          </button>

          <button onClick={() => setOotdResult({ items: [], description: "" })} style={{ width: "100%", marginTop: 10, padding: 12, borderRadius: 12, border: "1.5px dashed rgba(0,0,0,0.12)", background: "transparent", cursor: "pointer", fontFamily: "inherit", fontSize: 12, color: "#888" }}>✏️ 사진 없이 직접 기록하기</button>

          {ootdLogs.length > 0 && (
            <div style={{ marginTop: 20 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "#2A2A2A", marginBottom: 8 }}>최근 조합 다시 입기</div>
              {ootdLogs.slice(0, 3).map(log => (
                <div key={log.id} style={{ background: "rgba(255,255,255,0.7)", borderRadius: 12, padding: "10px 14px", marginBottom: 6, border: "1px solid rgba(0,0,0,0.06)", display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, color: "#888", marginBottom: 2 }}>{log.date}</div>
                    <div style={{ fontSize: 12, color: "#555", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {log.items.map(id => getItem(id)?.name).filter(Boolean).join(" + ") || log.description}
                    </div>
                  </div>
                  <button onClick={() => setOotdResult({ items: log.items.filter(id => getItem(id)), description: log.description })} style={{ padding: "6px 12px", borderRadius: 8, border: "none", background: "#6B2D3E", color: "#fff", cursor: "pointer", fontSize: 11, fontFamily: "inherit", fontWeight: 500, whiteSpace: "nowrap", flexShrink: 0 }}>이 조합으로</button>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      {ootdImage && !ootdResult && (
        <div>
          <div style={{ borderRadius: 16, overflow: "hidden", marginBottom: 12, maxHeight: 400, display: "flex", justifyContent: "center", background: "#000" }}>
            <img src={ootdImage} style={{ maxWidth: "100%", maxHeight: 400, objectFit: "contain" }} alt="OOTD" />
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button onClick={() => setOotdImage(null)} style={{ flex: 1, padding: 12, borderRadius: 12, border: "1.5px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 13, fontFamily: "inherit", color: "#888" }}>다시 선택</button>
            <button onClick={analyzeOotd} disabled={ootdAnalyzing} style={{ flex: 2, padding: 12, borderRadius: 12, border: "none", background: ootdAnalyzing ? "#B0A090" : "#2A2A2A", color: "#F5F0E1", cursor: ootdAnalyzing ? "default" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
              {ootdAnalyzing ? "옷장 사진과 비교 중..." : "AI 착장 분석하기"}
            </button>
          </div>
        </div>
      )}
      {ootdResult && (
        <div>
          {ootdImage && (
            <div style={{ borderRadius: 16, overflow: "hidden", marginBottom: 12, maxHeight: 300, display: "flex", justifyContent: "center", background: "#000" }}>
              <img src={ootdImage} style={{ maxWidth: "100%", maxHeight: 300, objectFit: "contain" }} alt="OOTD" />
            </div>
          )}
          <div style={{ background: "rgba(255,255,255,0.7)", borderRadius: 14, padding: 16, marginBottom: 12, border: "1px solid rgba(0,0,0,0.06)" }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: "#6B2D3E", marginBottom: 8 }}>AI 분석 결과</div>
            <div style={{ fontSize: 12, color: "#555", marginBottom: 12, lineHeight: 1.6 }}>{ootdResult.description}</div>
            {ootdResult.feedback && (
              <div style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 10, background: "rgba(107, 45, 62, 0.05)", borderLeft: "3.5px solid #6B2D3E" }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#6B2D3E", marginBottom: 4 }}>스타일 코멘트</div>
                <div style={{ fontSize: 11.5, color: "#555", lineHeight: 1.5 }}>{ootdResult.feedback}</div>
              </div>
            )}
            {ootdResult.uncertain?.map((u, idx) => (
              <div key={`${u.part}-${idx}`} style={{ marginBottom: 12, padding: "10px 12px", borderRadius: 10, background: "rgba(196,149,43,0.08)", border: "1px solid rgba(196,149,43,0.25)" }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "#2A2A2A", marginBottom: 2 }}>{u.part}, 이 중 어떤 거야?</div>
                {u.seen && <div style={{ fontSize: 11, color: "#888", marginBottom: 8, lineHeight: 1.45 }}>{u.seen}</div>}
                <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                  {u.options.map(id => {
                    const item = getItem(id);
                    if (!item) return null;
                    return (
                      <button key={id} onClick={() => resolveUncertain(idx, id)} style={{ flexShrink: 0, width: 84, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit", padding: 0 }}>
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} style={{ width: 84, height: 84, borderRadius: 10, objectFit: "cover", border: "1px solid rgba(0,0,0,0.08)", display: "block" }} />
                        ) : (
                          <div style={{ width: 84, height: 84, borderRadius: 10, border: "1px dashed rgba(0,0,0,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: "#888", boxSizing: "border-box" }}>사진 없음</div>
                        )}
                        <div style={{ fontSize: 10, color: "#555", marginTop: 4, lineHeight: 1.35, textAlign: "center" }}>{item.name}</div>
                      </button>
                    );
                  })}
                </div>
                <button onClick={() => resolveUncertain(idx, null)} style={{ marginTop: 6, padding: "4px 0", border: "none", background: "transparent", cursor: "pointer", fontSize: 11, color: "#888", fontFamily: "inherit" }}>이 중에 없어</button>
              </div>
            ))}
            {ootdResult.unknowns && ootdResult.unknowns.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "#6B2D3E", marginBottom: 6 }}>옷장에 없는 옷 ({ootdResult.unknowns.length}) — 탭하면 등록</div>
                <div style={{ fontSize: 11, color: "#888", marginBottom: 8, lineHeight: 1.45 }}>등록하면 오늘 착장에도 바로 붙어요. 빈 옷장도 여기서 채워져요.</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {ootdResult.unknowns.map((u, idx) => (
                    <button
                      key={`${u.name}-${idx}`}
                      onClick={() => registerUnknown(u)}
                      disabled={pendingUnknown?.name === u.name}
                      style={{ fontSize: 12, background: "rgba(107,45,62,0.04)", color: "#2A2A2A", padding: "8px 10px", borderRadius: 8, border: "1px solid rgba(107,45,62,0.18)", cursor: pendingUnknown?.name === u.name ? "default" : "pointer", fontFamily: "inherit", textAlign: "left", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}
                    >
                      <span>{u.name}{u.color ? ` · ${u.color}` : ""}</span>
                      <span style={{ fontSize: 11, color: "#6B2D3E", fontWeight: 600, flexShrink: 0 }}>{pendingUnknown?.name === u.name ? "입력 중..." : "+ 옷장에 넣기"}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {ootdResult.items.length === 0 && (ootdResult.unknowns?.length ?? 0) > 0 && (
              <div style={{ fontSize: 11, color: "#888", marginBottom: 8 }}>옷장에서 매칭된 옷이 없어. 위를 등록하면 기록이 시작돼.</div>
            )}
            <div style={{ fontSize: 12, fontWeight: 600, color: "#2A2A2A", marginBottom: 8 }}>매칭된 아이템 ({ootdResult.items.length})</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 12 }}>
              {ootdResult.items.map(id => { const item = getItem(id); if (!item) return null; return <ItemCard key={id} item={item} compact imageUrl={item.image_url} label={itemLabel(item)} onRemove={() => setOotdResult({ ...ootdResult, items: ootdResult.items.filter(i => i !== id) })} />; })}
            </div>

            {/* 혹시 이것도? — 착장에 안 잡힌 소품/가방 카테고리를 사진으로 원탭 추가 (자주 놓치는 부위) */}
            {(() => {
              const present = new Set(ootdResult.items.map(id => getItem(id)?.cat));
              const suggest = allItems
                .filter(i => !ootdResult.items.includes(i.id) && i.image_url && MISS_CATS.includes(i.cat) && !present.has(i.cat))
                .sort((a, b) => (wearData.counts[b.id] || 0) - (wearData.counts[a.id] || 0))
                .slice(0, 8);
              if (!suggest.length) return null;
              return (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 11, color: "#888", marginBottom: 6 }}>혹시 이것도? <span style={{ color: "#aaa" }}>탭해서 추가</span></div>
                  <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                    {suggest.map(item => (
                      <button key={item.id} onClick={() => setOotdResult({ ...ootdResult, items: [...ootdResult.items, item.id] })} style={{ flexShrink: 0, width: 64, border: "none", background: "transparent", cursor: "pointer", fontFamily: "inherit", padding: 0 }}>
                        <img src={item.image_url} alt={item.name} style={{ width: 64, height: 64, borderRadius: 10, objectFit: "cover", border: "1px solid rgba(0,0,0,0.08)", display: "block" }} />
                        <div style={{ fontSize: 9, color: "#666", marginTop: 3, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", textAlign: "center" }}>{item.name}</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })()}

            {ootdAddPicker ? (
              <div style={{ marginBottom: 12 }}>
                <input value={ootdSearchQuery} onChange={e => setOotdSearchQuery(e.target.value)} placeholder="아이템 검색..." style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1.5px solid rgba(0,0,0,0.1)", fontSize: 12, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none", marginBottom: 8, boxSizing: "border-box" }} />
                <div style={{ display: "flex", gap: 4, overflowX: "auto", marginBottom: 8, paddingBottom: 2 }}>
                  <Pill label="전체" active={pickerCat === "all"} onClick={() => setPickerCat("all")} />
                  {Object.entries({ ...CATEGORIES, ...customCats }).filter(([k]) => allItems.some(i => i.cat === k && !ootdResult.items.includes(i.id))).map(([k, v]) => (
                    <Pill key={k} label={v} active={pickerCat === k} onClick={() => setPickerCat(k)} />
                  ))}
                </div>
                <div style={{ maxHeight: 260, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
                  {allItems.filter(i => !ootdResult.items.includes(i.id)).filter(i => pickerCat === "all" || i.cat === pickerCat).filter(i => {
                    if (!ootdSearchQuery.trim()) return true;
                    const q = ootdSearchQuery.toLowerCase();
                    return i.name.toLowerCase().includes(q) || (i.brand || "").toLowerCase().includes(q) || (i.color || "").toLowerCase().includes(q) || (CATEGORIES[i.cat] || customCats[i.cat] || i.cat).includes(q);
                  }).map(item => (
                    <ItemCard key={item.id} item={item} compact imageUrl={item.image_url} label={itemLabel(item)} onClick={() => setOotdResult({ ...ootdResult, items: [...ootdResult.items, item.id] })} />
                  ))}
                </div>
                <button onClick={() => { setOotdAddPicker(false); setOotdSearchQuery(""); setPickerCat("all"); }} style={{ marginTop: 8, width: "100%", padding: 8, borderRadius: 8, border: "1px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: "#888" }}>닫기</button>
              </div>
            ) : (
              <button onClick={() => setOotdAddPicker(true)} style={{ width: "100%", padding: 8, borderRadius: 8, border: "1.5px dashed rgba(0,0,0,0.12)", background: "transparent", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: "#888", marginBottom: 12 }}>+ 아이템 직접 추가</button>
            )}
            <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>
              <input type="date" value={ootdDate} onChange={e => setOotdDate(e.target.value)} style={{ flex: 1, padding: "8px 12px", borderRadius: 8, border: "1.5px solid rgba(0,0,0,0.1)", fontSize: 12, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none", boxSizing: "border-box" }} />
            </div>
            <textarea value={ootdMemo} onChange={e => setOotdMemo(e.target.value)} placeholder="메모 (선택) — 어디 가는 길, 느낀 점 등" rows={2} style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1.5px solid rgba(0,0,0,0.1)", fontSize: 12, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none", marginBottom: 10, boxSizing: "border-box", resize: "vertical" }} />
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => { setOotdImage(null); setOotdResult(null); setOotdAddPicker(false); setOotdMemo(""); setOotdDate(new Date().toISOString().split("T")[0]); }} style={{ flex: 1, padding: 10, borderRadius: 10, border: "1px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 12, fontFamily: "inherit", color: "#888" }}>취소</button>
              <button onClick={saveOotdRecord} disabled={ootdSaving || ootdResult.items.length === 0} style={{ flex: 2, padding: 10, borderRadius: 10, border: "none", background: ootdSaving ? "#B0A090" : "#6B2D3E", color: "#fff", cursor: ootdSaving ? "default" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>{ootdSaving ? "AI 코멘트 생성 중..." : "오늘 착장 저장하기"}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
