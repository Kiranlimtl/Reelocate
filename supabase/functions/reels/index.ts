// POST /reels {url} with a user JWT → queue a reel, then kick processing in the background.
// POST /reels/process with the service-role key → claim and process a batch (cron sweep). Design decision 3.
import { createClient } from "npm:@supabase/supabase-js@2";
import { canonicalise } from "../_shared/scrape.ts";
import { processBatch, processReels, type ReelRow } from "../_shared/process.ts";

declare const EdgeRuntime: { waitUntil(p: Promise<unknown>): void };

const service = () => createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const kick = () =>
  EdgeRuntime.waitUntil(processBatch(service()).catch((e) => console.error("background batch:", e)));

const json = (status: number, body: unknown) => Response.json(body, { status });

async function submit(req: Request): Promise<Response> {
  const auth = req.headers.get("Authorization") ?? "";
  // Client acting as the caller, so RLS enforces ownership on every query.
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: auth } },
    auth: { persistSession: false },
  });
  const token = auth.replace(/^Bearer\s+/i, "");
  const { data: { user } } = token ? await db.auth.getUser(token) : { data: { user: null } };
  if (!user) return json(401, { error: "unauthorized" });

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
    if (req.method === "POST" && path.endsWith("/reels")) return await submit(req);
    return json(404, { error: "not_found" });
  } catch (e) {
    console.error(e);
    return json(500, { error: "internal" });
  }
});
