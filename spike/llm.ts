// Caption -> place candidates, via an OpenAI-compatible chat endpoint (SoCLaaS).
export type Candidate = {
  name: string;
  address: string;
  city: string;
  country: string;
  confidence: number;
  reason: string;
};
export type LlmResult = { ok: true; candidates: Candidate[] } | { ok: false; detail: string };

export type ReelInput = { url: string; caption: string; author: string; unmatchedTag: string | null };

const SYSTEM = `You extract real-world venues (restaurants, cafés, bars, shops, attractions, activities) named in an Instagram reel.
Return ONLY a JSON object: {"places":[{"name":"","address":"","city":"","country":"","confidence":0.0,"reason":""}]}
- Only venues the reel features or recommends. Skip venues mentioned in passing (e.g. "the chef used to work at X").
- One entry per distinct venue, never the same venue twice under different names. List-style reels ("Top 5 cafés") give several entries.
- address: street address, mall, hawker centre or neighbourhood exactly as given (e.g. "925 Yishun Central 1", "Maxwell Food Centre"); "" if none.
- confidence (0-1) = how sure you are this exact venue is named. Generic areas ("Shibuya", "Bali") are not venues.
- city/country: best hint from caption, hashtags or location text; "" if unknown.
- reason: under 15 words.
- No venue named -> {"places":[]}.`;

export const hashtags = (s: string) => s.match(/#[\p{L}\p{N}_]+/gu) ?? [];
export const mentions = (s: string) => s.match(/@[\w.]+/g) ?? [];

export function buildPrompt(r: ReelInput): string {
  return [
    `URL: ${r.url}`,
    `Account: ${r.author || "(unknown)"}`,
    r.unmatchedTag ? `Location tag (didn't match on Google): ${r.unmatchedTag}` : null,
    `Hashtags: ${hashtags(r.caption).join(" ") || "(none)"}`,
    `Mentions: ${mentions(r.caption).join(" ") || "(none)"}`,
    `Caption:\n${r.caption || "(empty)"}`,
  ].filter(Boolean).join("\n");
}

// Pure: raw model text -> validated candidates. Anything off -> ok:false (caller sends to review).
export function parseCandidates(text: string): LlmResult {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end < start) return { ok: false, detail: "no JSON in reply" };
  let data: unknown;
  try {
    data = JSON.parse(text.slice(start, end + 1));
  } catch {
    return { ok: false, detail: "invalid JSON" };
  }
  const places = (data as { places?: unknown })?.places;
  if (!Array.isArray(places)) return { ok: false, detail: "missing places array" };
  for (const p of places) {
    if (typeof p?.name !== "string" || !p.name.trim()) return { ok: false, detail: "place without name" };
    if (typeof p.confidence !== "number" || p.confidence < 0 || p.confidence > 1) {
      return { ok: false, detail: `bad confidence for ${p.name}` };
    }
  }
  return {
    ok: true,
    candidates: places.map((p) => ({
      name: p.name.trim(),
      address: typeof p.address === "string" ? p.address : "",
      city: typeof p.city === "string" ? p.city : "",
      country: typeof p.country === "string" ? p.country : "",
      confidence: p.confidence,
      reason: typeof p.reason === "string" ? p.reason : "",
    })),
  };
}

export async function extract(r: ReelInput): Promise<LlmResult> {
  const base = Deno.env.get("LLM_BASE_URL")!.replace(/\/+$/, "");
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${Deno.env.get("LLM_API_KEY")}` },
    body: JSON.stringify({
      model: Deno.env.get("LLM_MODEL"),
      temperature: 0,
      messages: [{ role: "system", content: SYSTEM }, { role: "user", content: buildPrompt(r) }],
    }),
  });
  if (!res.ok) return { ok: false, detail: `LLM HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` };
  const body = await res.json();
  return parseCandidates(body?.choices?.[0]?.message?.content ?? "");
}
