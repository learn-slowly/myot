// 옷장 통계 카드들이 공유하는 스타일. 값이 두 곳에 흩어지지 않게 여기 하나로 둔다.

export const statBox = {
  background: "rgba(255,255,255,0.7)",
  borderRadius: 12,
  padding: "12px 16px",
  border: "1px solid rgba(0,0,0,0.06)",
} as const;

export const statNum = { fontSize: 22, fontWeight: 700, color: "#6B2D3E" } as const;

export const statLabel = { fontSize: 11, color: "#888", marginTop: 2 } as const;

export const cardTitle = { fontSize: 12, fontWeight: 600, color: "#2A2A2A", marginBottom: 6 } as const;

// 이름표처럼 옷 이름을 나열할 때 쓰는 작은 알약
export const chip = (color: string, bg: string) => ({
  fontSize: 10,
  padding: "3px 8px",
  borderRadius: 16,
  background: bg,
  color,
} as const);

export const DAY_MS = 1000 * 60 * 60 * 24;
