// One queued reel -> scrape (once) -> tag-first / LLM -> Places -> decide -> rows (design decision 6).
// Runs with the service-role client; user_id always comes from the reel row, never from a request.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { scrape } from "./scrape.ts";
import { extract } from "./llm.ts";
import { type GPlace, queryFor, searchPlaces } from "./places.ts";
import { categoryFor, decide, type Decision, reelOutcome, strongMatches } from "./decide.ts";

export type ReelRow = {
  id: string;
  user_id: string;
  url: string;
  caption: string | null;
  author: string | null;
  ig_location_tag: string | null;
  scraped_at: string | null;
};

// deno-lint-ignore no-explicit-any
const must = <T>({ data, error }: { data: T; error: any }): T => {
  if (error) throw new Error(`db: ${error.message}`);
  return data;
};
export const summary = (g: GPlace) => ({ ...g, category: categoryFor(g.types) });

async function setReel(db: SupabaseClient, id: string, fields: Record<string, unknown>) {
  must(await db.from("reels").update(fields).eq("id", id));
}

// Existing place wins: details are stored once, at creation (saved-places spec).
async function savePlace(db: SupabaseClient, userId: string, g: GPlace): Promise<string> {
  must(
    await db.from("places").upsert({
      user_id: userId,
      google_place_id: g.id,
      name: g.name,
      address: g.address,
      location: `SRID=4326;POINT(${g.lng} ${g.lat})`,
      category: categoryFor(g.types),
      rating: g.rating,
    }, { onConflict: "user_id,google_place_id", ignoreDuplicates: true }),
  );
  return must(
    await db.from("places").select("id").eq("user_id", userId).eq("google_place_id", g.id).single(),
  )!.id;
}

async function link(db: SupabaseClient, row: Record<string, unknown>) {
  if (row.place_id) {
    must(await db.from("reel_places").upsert(row, { onConflict: "reel_id,place_id", ignoreDuplicates: true }));
  } else {
    must(await db.from("reel_places").insert(row));
  }
}

/** Returns true if Instagram was requested (caller spaces out scrapes). */
export async function processReel(db: SupabaseClient, reel: ReelRow, threshold: number): Promise<boolean> {
  let scraped = false;
  try {
    // 1. Scrape only if we have nothing stored (re-runs reuse the caption).
    if (!reel.scraped_at) {
      scraped = true;
      const s = await scrape(reel.url);
      if (!s.ok) {
        await setReel(db, reel.id, { status: "failed", fail_reason: "scrape_failed", fail_detail: s.detail });
        return scraped;
      }
      const raw = { caption: s.caption, author: s.author, ig_location_tag: s.locationTag };
      await setReel(db, reel.id, { ...raw, scrape_method: s.method, scraped_at: new Date().toISOString() });
      reel = { ...reel, ...raw };
    }
    const caption = reel.caption ?? "", tag = reel.ig_location_tag;

    // 2. Re-runs replace unconfirmed candidates; confirmed links stay.
    must(await db.from("reel_places").delete().eq("reel_id", reel.id).eq("confirmed", false));

    // 3. Location tag first: exactly one strong match -> done, no LLM.
    if (tag) {
      const strong = strongMatches(tag, await searchPlaces(tag));
      if (strong.length === 1) {
        const placeId = await savePlace(db, reel.user_id, strong[0]);
        await link(db, { reel_id: reel.id, place_id: placeId, extracted_name: tag, confidence: 1, source: "ig_tag", confirmed: true });
        await setReel(db, reel.id, { status: "saved", fail_reason: null, fail_detail: null });
        return scraped;
      }
    }

    // 4. LLM.
    const llm = await extract({ url: reel.url, caption, author: reel.author ?? "", unmatchedTag: tag });
    if (!llm.ok) {
      // HTTP failures are service errors; unparseable replies go to review (place-extraction spec).
      if (llm.detail.startsWith("LLM HTTP")) throw new Error(llm.detail);
      await setReel(db, reel.id, { status: "needs_review", fail_reason: "llm_invalid", fail_detail: llm.detail });
      return scraped;
    }
    if (!llm.candidates.length) {
      await setReel(db, reel.id, { status: "failed", fail_reason: "no_place_found", fail_detail: null });
      return scraped;
    }

    // 5. Each candidate matched and decided on its own.
    const decisions: Decision[] = [];
    for (const c of llm.candidates) {
      const d = decide(c.name, c.confidence, await searchPlaces(queryFor(c.name, c.address, c.city, c.country)), threshold);
      decisions.push(d);
      const base = {
        reel_id: reel.id, extracted_name: c.name, address_hint: c.address, city: c.city, country: c.country,
        confidence: c.confidence, reason: c.reason, source: "llm",
      };
      if (d.decision === "auto_save") {
        await link(db, { ...base, place_id: await savePlace(db, reel.user_id, d.place), confirmed: true, matches: [summary(d.place)] });
      } else {
        await link(db, { ...base, place_id: null, confirmed: false, matches: d.matches.map(summary) });
      }
    }

    // 6. Status from the decisions.
    await setReel(db, reel.id, { status: reelOutcome(decisions), fail_reason: null, fail_detail: null });
  } catch (e) {
    // Scraped data already stored stays; only status/reason change.
    console.error(`reel ${reel.id}:`, e);
    await setReel(db, reel.id, { status: "failed", fail_reason: "pipeline_error", fail_detail: String((e as Error).message ?? e) })
      .catch((e2) => console.error(`reel ${reel.id}: could not record failure:`, e2));
  }
  return scraped;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Claim up to n queued reels and process them one by one, 3 s between Instagram requests. */
export async function processBatch(db: SupabaseClient, n = 5): Promise<number> {
  return await processReels(db, must(await db.rpc("claim_reels", { n })) as ReelRow[]);
}

export async function processReels(db: SupabaseClient, reels: ReelRow[]): Promise<number> {
  const threshold = Number(Deno.env.get("THRESHOLD") ?? 0.8);
  let lastScraped = false;
  for (const reel of reels) {
    if (lastScraped && !reel.scraped_at) await sleep(3000); // ponytail: fixed gap; M4 bulk import gets a real rate limiter
    lastScraped = await processReel(db, reel, threshold);
  }
  return reels.length;
}
