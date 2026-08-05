"use client";

// 내 스타일 정하기. 첫 실행 온보딩과 나중에 고치기가 같은 화면을 쓴다.
// 여기서 정한 값이 살/말 판단과 찜 비교의 기준이 된다.

import { useState } from "react";
import { STYLE_AXIS_OPTIONS, PERSONAL_COLOR_OPTIONS } from "@/lib/prompts";
import type { UserProfile } from "@/types";

const PRINCIPLE_EXAMPLES = [
  "안 입는 옷 사지 않기",
  "빼입기 선호",
  "모자 안 씀",
  "노란색은 어렵다",
  "비슷한 옷 두 벌 사지 않기",
];

export function StyleProfileModal({ profile, onSave, onClose, firstTime = false }: {
  profile: UserProfile | null;
  onSave: (p: UserProfile) => Promise<string | null>;
  onClose: () => void;
  firstTime?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [axes, setAxes] = useState<string[]>(profile?.styleAxes ?? []);
  const [color, setColor] = useState<string>(profile?.personalColor ?? "");
  const [principles, setPrinciples] = useState<string[]>(profile?.principles ?? []);
  const [customAxis, setCustomAxis] = useState("");
  const [newPrinciple, setNewPrinciple] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAxis = (a: string) => setAxes(prev => prev.includes(a) ? prev.filter(x => x !== a) : [...prev, a]);
  const addCustomAxis = () => {
    const v = customAxis.trim();
    if (v && !axes.includes(v)) setAxes([...axes, v]);
    setCustomAxis("");
  };
  const addPrinciple = (v: string) => {
    const t = v.trim();
    if (t && !principles.includes(t)) setPrinciples([...principles, t]);
    setNewPrinciple("");
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const err = await onSave({ styleAxes: axes, personalColor: color || undefined, principles });
    setSaving(false);
    if (err) { setError(`저장하지 못했어요: ${err}`); return; }
    onClose();
  };

  const field = { width: "100%", padding: "9px 11px", borderRadius: 9, border: "1.5px solid rgba(0,0,0,0.1)", fontSize: 13, fontFamily: "inherit", background: "rgba(255,255,255,0.7)", outline: "none", boxSizing: "border-box" as const };
  const chipBtn = (on: boolean) => ({
    padding: "8px 14px", borderRadius: 18, cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 500,
    border: on ? "1.5px solid #6B2D3E" : "1.5px solid rgba(0,0,0,0.12)",
    background: on ? "#6B2D3E" : "rgba(255,255,255,0.7)", color: on ? "#fff" : "#666",
  });

  const STEPS = [
    {
      title: "어떤 스타일을 입어요?",
      hint: "여러 개 골라도 되고, 없는 건 직접 적어도 돼요. 나중에 바꿀 수 있어요.",
      body: (
        <>
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 12 }}>
            {[...STYLE_AXIS_OPTIONS, ...axes.filter(a => !STYLE_AXIS_OPTIONS.includes(a))].map(a => (
              <button key={a} onClick={() => toggleAxis(a)} style={chipBtn(axes.includes(a))}>{a}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <input value={customAxis} onChange={e => setCustomAxis(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") addCustomAxis(); }}
              placeholder="여기 없는 스타일 직접 적기" style={{ ...field, flex: 1 }} />
            <button onClick={addCustomAxis} style={{ padding: "9px 14px", borderRadius: 9, border: "1.5px solid rgba(107,45,62,0.25)", background: "transparent", color: "#6B2D3E", cursor: "pointer", fontSize: 13, fontFamily: "inherit", fontWeight: 500 }}>추가</button>
          </div>
        </>
      ),
    },
    {
      title: "퍼스널컬러를 아세요?",
      hint: "모르면 건너뛰어도 돼요. 알면 색이 어울리는지 더 잘 봐줘요.",
      body: (
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>
          {PERSONAL_COLOR_OPTIONS.map(c => (
            <button key={c} onClick={() => setColor(color === c ? "" : c)} style={chipBtn(color === c)}>{c}</button>
          ))}
          <button onClick={() => setColor("")} style={chipBtn(color === "")}>모르겠어요</button>
        </div>
      ),
    },
    {
      title: "지키고 싶은 게 있어요?",
      hint: "옷 살지 말지 판단할 때 이 원칙을 지켜줄게요. 없으면 건너뛰어도 돼요.",
      body: (
        <>
          {principles.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 10 }}>
              {principles.map(p => (
                <div key={p} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 9, background: "rgba(255,255,255,0.7)", border: "1px solid rgba(0,0,0,0.06)" }}>
                  <span style={{ flex: 1, fontSize: 13, color: "#2A2A2A" }}>{p}</span>
                  <button onClick={() => setPrinciples(principles.filter(x => x !== p))} style={{ border: "none", background: "transparent", color: "#bbb", cursor: "pointer", fontSize: 14 }}>✕</button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
            <input value={newPrinciple} onChange={e => setNewPrinciple(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter") addPrinciple(newPrinciple); }}
              placeholder="예: 안 입는 옷 사지 않기" style={{ ...field, flex: 1 }} />
            <button onClick={() => addPrinciple(newPrinciple)} style={{ padding: "9px 14px", borderRadius: 9, border: "1.5px solid rgba(107,45,62,0.25)", background: "transparent", color: "#6B2D3E", cursor: "pointer", fontSize: 13, fontFamily: "inherit", fontWeight: 500 }}>추가</button>
          </div>
          <div style={{ fontSize: 11, color: "#999", marginBottom: 6 }}>눌러서 바로 넣기</div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {PRINCIPLE_EXAMPLES.filter(e => !principles.includes(e)).map(e => (
              <button key={e} onClick={() => addPrinciple(e)} style={{ padding: "5px 11px", borderRadius: 16, border: "1px dashed rgba(0,0,0,0.15)", background: "transparent", color: "#888", cursor: "pointer", fontSize: 11, fontFamily: "inherit" }}>+ {e}</button>
            ))}
          </div>
        </>
      ),
    },
  ];

  const cur = STEPS[step];
  const isLast = step === STEPS.length - 1;

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 100, display: "flex", alignItems: "flex-end", justifyContent: "center" }} onClick={firstTime ? undefined : onClose}>
      <div onClick={e => e.stopPropagation()} style={{ width: "100%", maxWidth: 480, maxHeight: "88vh", overflowY: "auto", background: "linear-gradient(160deg, #F5F0E1, #E8E0D0)", borderRadius: "20px 20px 0 0", padding: "20px 16px 32px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
          <span style={{ fontSize: 16, fontWeight: 700, color: "#2A2A2A" }}>{firstTime ? "내 스타일 정하기" : "내 스타일 고치기"}</span>
          {!firstTime && <button onClick={onClose} style={{ border: "none", background: "transparent", fontSize: 18, cursor: "pointer", color: "#888" }}>✕</button>}
        </div>

        {/* 단계 표시 */}
        <div style={{ display: "flex", gap: 4, marginBottom: 16 }}>
          {STEPS.map((_, i) => (
            <div key={i} style={{ flex: 1, height: 3, borderRadius: 2, background: i <= step ? "#6B2D3E" : "rgba(0,0,0,0.1)" }} />
          ))}
        </div>

        <div style={{ fontSize: 15, fontWeight: 600, color: "#2A2A2A", marginBottom: 4 }}>{cur.title}</div>
        <div style={{ fontSize: 12, color: "#888", marginBottom: 14, lineHeight: 1.5 }}>{cur.hint}</div>

        <div style={{ marginBottom: 18 }}>{cur.body}</div>

        {error && <div style={{ fontSize: 12, color: "#E85D5D", marginBottom: 8 }}>{error}</div>}

        <div style={{ display: "flex", gap: 8 }}>
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} style={{ flex: 1, padding: 12, borderRadius: 10, border: "1px solid rgba(0,0,0,0.1)", background: "transparent", cursor: "pointer", fontSize: 13, fontFamily: "inherit", color: "#888" }}>이전</button>
          )}
          {!isLast ? (
            <button onClick={() => setStep(step + 1)} style={{ flex: 2, padding: 12, borderRadius: 10, border: "none", background: "#2A2A2A", color: "#F5F0E1", cursor: "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
              {step === 0 && !axes.length ? "건너뛰기" : "다음"}
            </button>
          ) : (
            <button onClick={save} disabled={saving} style={{ flex: 2, padding: 12, borderRadius: 10, border: "none", background: saving ? "#B0A090" : "#6B2D3E", color: "#fff", cursor: saving ? "default" : "pointer", fontSize: 13, fontWeight: 600, fontFamily: "inherit" }}>
              {saving ? "저장 중..." : "다 됐어요"}
            </button>
          )}
        </div>

        {firstTime && !isLast && (
          <button onClick={save} disabled={saving} style={{ width: "100%", marginTop: 8, padding: 8, border: "none", background: "transparent", color: "#aaa", cursor: "pointer", fontSize: 12, fontFamily: "inherit" }}>나중에 할래요</button>
        )}
      </div>
    </div>
  );
}
