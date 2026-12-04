// Spike runner: reels.txt -> scrape -> tag-first Places -> LLM fallback -> Places -> decide -> results.json + table.
// Usage (from spike/): deno task scrape   |   deno task run
import { scrape } from "../supabase/functions/_shared/scrape.ts";
import { extract } from "../supabase/functions/_shared/llm.ts";
import { type GPlace, queryFor, searchPlaces } from "../supabase/functions/_shared/places.ts";
import { categoryFor, decide, strongMatches } from "../supabase/functions/_shared/decide.ts";

const scrapeOnly = Deno.args.includes("--scrape-only");
const required = scrapeOnly ? [] : ["LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL", "GOOGLE_PLACES_API_KEY"];
const missing = required.filter((k) => !Deno.env.get(k));
if (missing.length) {
  console.error(`Missing in spike/.env: ${missing.join(", ")} (see spike/.env.example)`);
  Deno.exit(1);
}
const threshold = Number(Deno.env.get("THRESHOLD") ?? 0.8);

const urls = (await Deno.readTextFile("reels.txt")).split(/\r?\n/).map((l) => l.trim())
  .filter((l) => l && !l.startsWith("#"));
if (!urls.length) {
  console.error("spike/reels.txt has no URLs.");
  Deno.exit(1);
}

const summary = (g: GPlace) => ({ ...g, category: categoryFor(g.types) });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// deno-lint-ignore no-explicit-any
const results: any[] = [];
const rows: Record<string, unknown>[] = [];

for (const [i, url] of urls.entries()) {
  if (i) await sleep(3000); // ponytail: fixed delay, the bulk importer gets a real rate limiter
  const s = await scrape(url);
  if (!s.ok) {
    results.push(s);
    rows.push({ reel: url.slice(-16), method: "-", outcome: `FAIL scrape_failed (${s.detail})` });
    continue;
  }
  if (scrapeOnly) {
    results.push(s);
    rows.push({ reel: s.url.slice(-16), method: s.method, tag: s.locationTag ?? "-", caption: s.caption.slice(0, 50) });
    continue;
  }

  const reel = { ...s, llmCalled: false, candidates: [] as unknown[], failReason: null as string | null };
  results.push(reel);
  try {
    // 1. Location tag first: exactly one strong match -> done, no LLM.
    if (s.locationTag) {
      const found = await searchPlaces(s.locationTag);
      const strong = strongMatches(s.locationTag, found);
      if (strong.length === 1) {
        reel.candidates.push({ name: s.locationTag, source: "ig_tag", confidence: 1, decision: "auto_save", place: summary(strong[0]) });
        rows.push({ reel: s.url.slice(-16), method: s.method, source: "ig_tag", name: s.locationTag, conf: 1, outcome: `AUTO ${strong[0].name}` });
        continue;
      }
    }
    // 2. LLM fallback.
    reel.llmCalled = true;
    const llm = await extract({ url: s.url, caption: s.caption, author: s.author, unmatchedTag: s.locationTag });
    if (!llm.ok) {
      reel.failReason = "llm_invalid";
      rows.push({ reel: s.url.slice(-16), method: s.method, source: "llm", outcome: `REVIEW (${llm.detail})` });
      continue;
    }
    if (!llm.candidates.length) {
      reel.failReason = "no_place_found";
      rows.push({ reel: s.url.slice(-16), method: s.method, source: "llm", outcome: "FAIL no_place_found" });
      continue;
    }
    // 3. Each candidate matched and decided on its own.
    for (const c of llm.candidates) {
      const found = await searchPlaces(queryFor(c.name, c.address, c.city, c.country));
      const d = decide(c.name, c.confidence, found, threshold);
      reel.candidates.push(
        d.decision === "auto_save"
          ? { ...c, source: "llm", decision: d.decision, place: summary(d.place) }
          : { ...c, source: "llm", decision: d.decision, why: d.why, matches: d.matches.map(summary) },
      );
      rows.push({
        reel: s.url.slice(-16), method: s.method, source: "llm", name: c.name, conf: c.confidence,
        outcome: d.decision === "auto_save" ? `AUTO ${d.place.name}` : `REVIEW (${d.why})`,
      });
    }
  } catch (e) {
    reel.failReason = `error: ${(e as Error).message}`;
    rows.push({ reel: s.url.slice(-16), method: s.method, outcome: `ERROR ${(e as Error).message}` });
  }
}

console.table(rows);
const scraped = results.filter((r) => r.ok).length;
const tagged = results.filter((r) => r.ok && r.locationTag).length;
console.log(`Scraped ${scraped}/${urls.length} · location tag exposed on ${tagged} · threshold ${threshold}`);
if (scrapeOnly) {
  if (scraped < 15) console.log("EARLY GATE FAILED: fewer than 15 scraped. Write up findings before spending on LLM/Places.");
} else {
  await Deno.writeTextFile("results.json", JSON.stringify(results, null, 2));
  console.log("Wrote spike/results.json");
}
