"use client";

// 옷장 통계 조립 지점. 각 카드의 알맹이는 옆 파일들에 있다.

import { CATEGORIES, SEASONS, type Season } from "@/data/closet";
import type { App } from "@/app/useAppState";
import { SeasonUsageCard } from "./SeasonUsageCard";
import { WearStats } from "./WearStats";
import { StyleAnalysis } from "./StyleAnalysis";
import { statBox, statNum, statLabel, cardTitle } from "./statStyles";

// 시즌이 걸쳐 있는 달 (겨울은 12월~다음해 2월)
const SEASON_START_MONTH: Record<Season, number> = { spring: 3, summer: 6, fall: 9, winter: 12 };
const SEASON_END_MONTH: Record<Season, number> = { spring: 5, summer: 8, fall: 11, winter: 2 };

const ACQUIRED_LABEL: Record<string, string> = { new: "새옷 구매", gift: "선물", used: "중고구매" };

const selectStyle = {
  flex: 1, padding: "6px 8px", borderRadius: 6, border: "1px solid rgba(0,0,0,0.1)",
  fontSize: 12, fontFamily: "inherit", background: "rgba(255,255,255,0.7)",
} as const;

export function ClosetStats({ app }: { app: App }) {
  const {
    allItems, customCats, wearData,
    statsSeason, setStatsSeason, statsYear, setStatsYear,
    styleAnalysis, setStyleAnalysis, analyzingStyle, setAnalyzingStyle, profile,
  } = app;

  // 고른 시즌에 새로 들인 옷
  const [selYear, selSeason] = statsSeason.split("-") as [string, Season];
  const sYear = parseInt(selYear);
  const sStart = new Date(sYear, SEASON_START_MONTH[selSeason] - 1, 1);
  const sEnd = new Date(selSeason === "winter" ? sYear + 1 : sYear, SEASON_END_MONTH[selSeason], 0, 23, 59, 59);
  const seasonNew = allItems.filter(i => {
    if (!i.purchased_at) return false;
    const d = new Date(i.purchased_at);
    return d >= sStart && d <= sEnd;
  });
  const yearNew = allItems.filter(i => i.purchased_at?.startsWith(String(statsYear)));

  // 고를 수 있는 연도 = 구매일이 있는 연도 + 올해
  const years = [...new Set(allItems.filter(i => i.purchased_at).map(i => parseInt(i.purchased_at!.slice(0, 4))))];
  const thisYear = new Date().getFullYear();
  if (!years.includes(thisYear)) years.push(thisYear);
  years.sort((a, b) => b - a);

  const seasonOptions = years.flatMap(y =>
    (["spring", "summer", "fall", "winter"] as Season[]).map(s => ({ value: `${y}-${s}`, label: `${y} ${SEASONS[s]}` }))
  );

  const byAcquired: Record<string, number> = {};
  allItems.forEach(i => {
    const via = ACQUIRED_LABEL[i.acquired_via ?? ""] ?? "미입력";
    byAcquired[via] = (byAcquired[via] || 0) + 1;
  });

  const allCats = { ...CATEGORIES, ...customCats };
  const byCat: Record<string, number> = {};
  allItems.forEach(i => { const label = allCats[i.cat] || i.cat; byCat[label] = (byCat[label] || 0) + 1; });
  const topCats = Object.entries(byCat).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ ...statBox, marginBottom: 8 }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10 }}>
          <select value={statsSeason} onChange={e => setStatsSeason(e.target.value)} style={selectStyle}>
            {seasonOptions.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <select value={statsYear} onChange={e => setStatsYear(parseInt(e.target.value))} style={selectStyle}>
            {years.map(y => <option key={y} value={y}>{y}년</option>)}
          </select>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {[
            { num: allItems.length, label: "전체" },
            { num: seasonNew.length, label: `${selYear} ${SEASONS[selSeason]} 신규` },
            { num: yearNew.length, label: `${statsYear}년 신규` },
          ].map(({ num, label }) => (
            <div key={label} style={{ flex: 1, textAlign: "center" }}>
              <div style={statNum}>{num}</div>
              <div style={statLabel}>{label}</div>
            </div>
          ))}
        </div>
      </div>

      <SeasonUsageCard allItems={allItems} wearCounts={wearData.counts} />

      <div style={{ ...statBox, marginBottom: 8 }}>
        <div style={{ ...cardTitle, marginBottom: 8 }}>카테고리별</div>
        {topCats.map(([cat, count]) => (
          <div key={cat} style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 12, color: "#555", flex: 1 }}>{cat}</span>
            <div style={{ flex: 2, height: 6, borderRadius: 3, background: "rgba(0,0,0,0.06)", overflow: "hidden" }}>
              <div style={{ width: `${(count / allItems.length) * 100}%`, height: "100%", borderRadius: 3, background: "#6B2D3E" }} />
            </div>
            <span style={{ fontSize: 11, color: "#888", minWidth: 24, textAlign: "right" }}>{count}</span>
          </div>
        ))}
      </div>

      <div style={{ ...statBox, marginBottom: 8 }}>
        <div style={cardTitle}>입수 경로</div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          {Object.entries(byAcquired).map(([via, count]) => (
            <span key={via} style={{ fontSize: 12, color: "#555" }}>{via} <strong style={{ color: "#6B2D3E" }}>{count}</strong></span>
          ))}
        </div>
      </div>

      <WearStats allItems={allItems} wearData={wearData} />

      <StyleAnalysis
        allItems={allItems}
        customCats={customCats}
        profile={profile}
        styleAnalysis={styleAnalysis}
        setStyleAnalysis={setStyleAnalysis}
        analyzingStyle={analyzingStyle}
        setAnalyzingStyle={setAnalyzingStyle}
      />
    </div>
  );
}
