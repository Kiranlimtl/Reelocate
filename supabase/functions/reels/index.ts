// POST /reels {url} with a user JWT → queue a reel, then kick processing in the background.
// POST /reels/search {query} with a user JWT → up to 5 Google places, in the shape of reel_places.matches (m3-review-inbox).
// POST /reels/process with the service-role key → claim and process a batch (cron sweep). Design decision 3.
import { createClient } from "npm:@supabase/supabase-js@2";
import { canonicalise } from "../_shared/scrape.ts";
import { searchPlaces } from "../_shared/places.ts";
import { processBatch, processReels, type ReelRow, summary } from "../_shared/process.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const kick = () =>
  EdgeRuntime.waitUntil(processBatch(service()).catch((e) => console.error("background batch:", e)));

const json = (status: number, body: unknown) => Response.json(body, { status });

// Client acting as the caller, so RLS enforces ownership on every query. Null without a valid user token.
async function userClient(req: Request) {
  const auth = req.headers.get("Authorization") ?? "";
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const token = auth.replace(/^Bearer\s+/i, "");
  const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
  return user ? db : null;
}

async function submit(req: Request): Promise<Response> {
  const db = await userClient(req);
  if (!db) return json(401, { error: "unauthorized" });

  const body = await req.json().catch(() => null);
  const url = typeof body?.url === "string" ? canonicalise(body.url) : null;
  if (!url) return json(400, { error: "invalid_url" });

  const ins = await db.from("reels").insert({ url }).select("id, status").single();
  if (!ins.error) {
    kick();
    return json(201, { reel_id: ins.data.id, status: ins.data.status });
  }
  if (ins.error.code !== "23505") throw ins.error;

  // unique (user_id, url) hit: return the caller's existing reel.
  const { data: reel, error } = await db.from("reels").select("id, status, reel_places(place_id)").eq("url", url).single();
  if (error) throw error;
  return json(200, {
    error: "already_saved",
    reel_id: reel.id,
    status: reel.status,
    place_ids: [...new Set(reel.reel_places.map((r: { place_id: string | null }) => r.place_id).filter(Boolean))],
  });
}

async function search(req: Request): Promise<Response> {
  if (!await userClient(req)) return json(401, { error: "unauthorized" });
  const body = await req.json().catch(() => null);
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  if (!query || query.length > 200) return json(400, { error: "invalid_query" });
  try {
    return json(200, { results: (await searchPlaces(query)).map(summary) });
  } catch (e) {
    console.error("search:", e);
    return json(502, { error: "search_failed" });
  }
}

// Auth = can the caller's key run claim_reels? It's revoked from anon/authenticated, so only a service-level key
// (legacy service_role JWT or sb_secret_…) gets through, whichever one cron stores. No key-string comparison.
async function processRoute(req: Request): Promise<Response> {
  const key = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!key) return json(401, { error: "unauthorized" });
  const caller = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
  const { data, error } = await caller.rpc("claim_reels", { n: 5 });
  if (error) {
    console.error("process auth/claim:", error.message); // ponytail: any claim error reads as 401; DB outages show in logs
    return json(401, { error: "unauthorized" });
  }
  return json(200, { processed: await processReels(service(), data as ReelRow[]) });
}

Deno.serve(async (req) => {
  const path = new URL(req.url).pathname.replace(/\/+$/, "");
  try {
    if (req.method === "POST" && path.endsWith("/reels/process")) return await processRoute(req);
    if (req.method === "POST" && path.endsWith("/reels/search")) return await search(req);
    if (req.method === "POST" && path.endsWith("/reels")) return await submit(req);
    return json(404, { error: "not_found" });
  } catch (e) {
    console.error(e);
    return json(500, { error: "internal" });
  }
});
