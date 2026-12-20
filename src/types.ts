// DB row / app-level shared types

export interface OotdUnknown {
  name: string;
  cat?: string;
  color?: string;
}

// AI가 하나로 못 좁힌 부위. 사용자가 사진을 보고 고른다.
export interface OotdUncertain {
  part: string;
  seen: string;
  options: string[]; // 옷장 아이템 id
}

export interface OotdLog {
  id: string;
  date: string;
  items: string[];
  description: string;
  image_url?: string;
  memo?: string;
}

export interface LetgoItem {
  dbId: string;
  id: string;
  reason?: string;
  addedAt: string;
  status: string;
}

export interface WishStatus {
  id: string;
  label: string;
  color: string;
}

export interface UserProfile {
  styleAxes: string[];      // 스타일 축 (복수). 예: ["워크웨어", "아이비"]
  personalColor?: string;   // 퍼스널컬러. 예: "웜톤 가을"
  principles: string[];     // 개인 원칙. 예: ["안 입는 옷 사지 않기"]
}

export interface Weather {
  temp: number;
  desc: string;
  icon: string;
}

export interface CompareCandidate {
  name: string;
  price?: string;
  note?: string;
  imageUrl?: string;
}

export interface CompareVerdictRow {
  name: string;
  verdict: string; // "살" | "고민" | "말"
  reason: string;
}

export interface CompareResult {
  items: CompareVerdictRow[];
  topPick: string; // 살/고민 중 하나만 산다면 이것 (전부 말이면 빈 문자열)
  summary: string;
}
