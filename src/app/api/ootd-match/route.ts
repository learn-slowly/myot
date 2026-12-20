import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { MAX_CANDIDATE_IMAGES } from "@/lib/ootd";

// 착장 사진과 옷장 후보 사진들을 한 번에 보내 나란히 비교한다 (OOTD 분석 2단계)
export const maxDuration = 120;

// 옷장 사진 주소는 사용자가 넣은 값이라, 내부망 주소를 서버가 열지 않도록 거른다
function isPublicHttps(raw: string): boolean {
  try {
    const u = new URL(raw);
    const host = u.hostname.toLowerCase();
    if (u.protocol !== "https:" || u.port || u.username) return false;
    if (/^[\d.]+$/.test(host) || host.includes(":") || !host.includes(".")) return false;
    return !/\.(local|localhost|internal)$/.test(host);
  } catch {
    return false;
  }
}

async function fetchThumb(url: string): Promise<string | null> {
  if (!isPublicHttps(url)) return null;
  try {
    const r = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(10000) });
    if (!r.ok) return null;
    const out = await sharp(Buffer.from(await r.arrayBuffer()))
      .rotate()
      .resize(600, 600, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return out.toString("base64");
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey || apiKey === "your-api-key-here") {
    return NextResponse.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 500 });
  }

  let image: string, prompt: string;
  let candidates: { id: string; imageUrl: string }[];
  try {
    const body = await req.json();
    image = body.image;
    prompt = body.prompt;
    candidates = Array.isArray(body.candidates) ? body.candidates.slice(0, MAX_CANDIDATE_IMAGES) : [];
    if (typeof image !== "string" || !image || typeof prompt !== "string" || !prompt) throw new Error();
  } catch {
    return NextResponse.json({ error: "잘못된 요청 형식" }, { status: 400 });
  }

  const thumbs = await Promise.all(candidates.map(c => fetchThumb(String(c.imageUrl))));

  const content: Array<Record<string, unknown>> = [
    { type: "text", text: "오늘 착장 사진:" },
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
  ];
  candidates.forEach((c, i) => {
    const data = thumbs[i];
    if (!data) {
      content.push({ type: "text", text: `옷장 후보 ${c.id}: (사진을 불러오지 못함)` });
      return;
    }
    content.push({ type: "text", text: `옷장 후보 ${c.id}:` });
    content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data } });
  });
  content.push({ type: "text", text: prompt });

  let response: Response;
  try {
    response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        // 사고 토큰도 여기서 빠지므로 여유 있게 (모자라면 JSON이 중간에 잘린다)
        max_tokens: 12000,
        thinking: { type: "adaptive" },
        output_config: { effort: "medium" },
        messages: [{ role: "user", content }],
      }),
      signal: AbortSignal.timeout(100000),
    });
  } catch {
    return NextResponse.json({ error: "AI 비교 요청에 실패했어요 (네트워크)" }, { status: 502 });
  }

  if (!response.ok) {
    console.error("ootd-match Anthropic 오류:", response.status, await response.text());
    return NextResponse.json({ error: `Anthropic API error: ${response.status}` }, { status: response.status });
  }
  return NextResponse.json(await response.json());
}
