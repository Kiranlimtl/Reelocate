import { assertEquals } from "jsr:@std/assert@1";
import { categoryFor, decide, reelOutcome } from "./decide.ts";
import { parseCandidates } from "./llm.ts";
import { canonicalise, findLocationTag, parseEmbed } from "./scrape.ts";
import type { GPlace } from "./places.ts";

const p = (name: string, types: string[] = ["restaurant"]): GPlace => ({
  id: name, name, address: "", lat: 0, lng: 0, types, rating: 4.5,
});

Deno.test("confident + one strong match -> auto_save", () => {
  const d = decide("Tiong Bahru Bakery", 0.9, [p("Tiong Bahru Bakery"), p("Some Other Place")]);
  assertEquals(d.decision, "auto_save");
});

Deno.test("low confidence -> needs_review", () => {
  assertEquals(decide("Tiong Bahru Bakery", 0.6, [p("Tiong Bahru Bakery")]).decision, "needs_review");
});

Deno.test("several strong matches -> needs_review", () => {
  const d = decide("Starbucks", 0.95, [p("Starbucks Orchard"), p("Starbucks Bugis")]);
  assertEquals(d.decision, "needs_review");
});

Deno.test("no matches -> needs_review", () => {
  assertEquals(decide("Nowhere Cafe", 0.95, []).decision, "needs_review");
});

Deno.test("threshold is inclusive and diacritics are ignored", () => {
  assertEquals(decide("Café de Flore", 0.8, [p("Cafe de Flore")]).decision, "auto_save");
});

Deno.test("category from Google types", () => {
  assertEquals(categoryFor(["restaurant", "food"]), "Food");
  assertEquals(categoryFor(["cafe", "food"]), "Drinks/Café");
  assertEquals(categoryFor(["ramen_restaurant"]), "Food");
  assertEquals(categoryFor(["museum"]), "Sights");
  assertEquals(categoryFor(["point_of_interest", "establishment"]), "Other");
});

Deno.test("LLM output validation", () => {
  assertEquals(parseCandidates('```json\n{"places":[{"name":"A","confidence":0.9}]}\n```').ok, true);
  assertEquals(parseCandidates('{"places":[]}'), { ok: true, candidates: [] });
  assertEquals(parseCandidates('{"places":[{"name":"A","confidence":1.4}]}').ok, false);
  assertEquals(parseCandidates("sorry, no idea").ok, false);
});

Deno.test("scrape helpers", () => {
  assertEquals(canonicalise("https://instagram.com/reel/ABC_1-x/?igsh=xyz"), "https://www.instagram.com/reel/ABC_1-x/");
  assertEquals(canonicalise("https://www.instagram.com/p/XYZ/"), "https://www.instagram.com/p/XYZ/");
  assertEquals(canonicalise("https://youtube.com/watch?v=1"), null);
  assertEquals(findLocationTag('x \\"location\\":{\\"id\\":\\"1\\",\\"name\\":\\"Caf\\u00e9 X\\"}'), "Café X");
  assertEquals(findLocationTag('<a href="/explore/locations/" role="link"><span>Locations</span></a>'), null);
  assertEquals(
    findLocationTag('<a class="x" href="/explore/locations/123456/baoer-cafe/" role="link"><span>Baoer Caf&#xe9;</span></a>'),
    "Baoer Café",
  );
  assertEquals(
    parseEmbed('<div class="Caption"><a class="CaptionUsername" href="#">foodie</a><br/>Best &amp; cheap<br/>#sg<div class="CaptionComments">'),
    { author: "foodie", caption: "Best & cheap\n#sg" },
  );
});

Deno.test("reelOutcome: all auto -> saved, any review -> needs_review", () => {
  const auto = decide("A", 0.9, [p("A")]), review = decide("B", 0.5, [p("B")]);
  assertEquals(reelOutcome([auto, auto]), "saved");
  assertEquals(reelOutcome([auto, review, auto]), "needs_review");
  assertEquals(reelOutcome([review, review]), "needs_review");
});
