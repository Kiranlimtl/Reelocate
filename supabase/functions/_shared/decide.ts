// Pure decision logic: no I/O, unit-tested in decide_test.ts.
import type { GPlace } from "./places.ts";

export type Category = "Food" | "Drinks/Café" | "Activities" | "Sights" | "Shopping" | "Other";
export type Decision =
  | { decision: "auto_save"; place: GPlace }
  | { decision: "needs_review"; matches: GPlace[]; why: string };

export const normalise = (s: string) =>
  s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// ponytail: space-insensitive substring match either way ("Baoer" ~ "Bao Er"); swap for fuzzy scoring if near-misses persist.
export function strongMatches(name: string, results: GPlace[]): GPlace[] {
  const n = normalise(name).replaceAll(" ", "");
  if (!n) return [];
  return results.filter((r) => {
    const g = normalise(r.name).replaceAll(" ", "");
    return g !== "" && (g.includes(n) || n.includes(g));
  });
}

export function decide(name: string, confidence: number, results: GPlace[], threshold = 0.8): Decision {
  const strong = strongMatches(name, results);
  if (confidence >= threshold && strong.length === 1) return { decision: "auto_save", place: strong[0] };
  const why = confidence < threshold
    ? `confidence ${confidence} < ${threshold}`
    : strong.length === 0
    ? "no strong Google match"
    : `${strong.length} strong Google matches`;
  return { decision: "needs_review", matches: results, why };
}

const EXACT: Record<string, Category> = {
  restaurant: "Food", food: "Food", bakery: "Food", meal_takeaway: "Food", meal_delivery: "Food",
  food_court: "Food", dessert_shop: "Food", ice_cream_shop: "Food",
  cafe: "Drinks/Café", coffee_shop: "Drinks/Café", bar: "Drinks/Café", pub: "Drinks/Café", wine_bar: "Drinks/Café",
  night_club: "Drinks/Café", tea_house: "Drinks/Café", juice_shop: "Drinks/Café", cafeteria: "Drinks/Café",
  tourist_attraction: "Sights", museum: "Sights", art_gallery: "Sights", park: "Sights", church: "Sights",
  place_of_worship: "Sights", hindu_temple: "Sights", mosque: "Sights", historical_landmark: "Sights",
  monument: "Sights", observation_deck: "Sights", national_park: "Sights", garden: "Sights", beach: "Sights",
  amusement_park: "Activities", bowling_alley: "Activities", gym: "Activities", spa: "Activities",
  zoo: "Activities", aquarium: "Activities", movie_theater: "Activities", stadium: "Activities",
  hiking_area: "Activities", water_park: "Activities", escape_room: "Activities", karaoke: "Activities",
  shopping_mall: "Shopping", market: "Shopping", store: "Shopping", department_store: "Shopping",
};

// Google lists the primary type first, so the first mapped type wins.
export function categoryFor(types: string[]): Category {
  for (const t of types) {
    if (EXACT[t]) return EXACT[t];
    if (t.endsWith("_restaurant")) return "Food";
    if (t.endsWith("_bar")) return "Drinks/Café";
    if (t.endsWith("_store")) return "Shopping";
  }
  return "Other";
}

// Reel status from its candidates' decisions (place-extraction spec). Empty never happens: no candidates = no_place_found.
export const reelOutcome = (decisions: Decision[]): "saved" | "needs_review" =>
  decisions.every((d) => d.decision === "auto_save") ? "saved" : "needs_review";
