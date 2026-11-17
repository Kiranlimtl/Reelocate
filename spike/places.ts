// Google Places API (New) Text Search, only the six fields we need (field mask keeps the cheaper SKU).
export type GPlace = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  types: string[];
  rating: number | null;
};

const FIELDS = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.location",
  "places.types",
  "places.rating",
].join(",");

export async function searchPlaces(query: string): Promise<GPlace[]> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": Deno.env.get("GOOGLE_PLACES_API_KEY")!,
      "X-Goog-FieldMask": FIELDS,
    },
    body: JSON.stringify({ textQuery: query, pageSize: 5 }),
  });
  if (!res.ok) throw new Error(`Places HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  // deno-lint-ignore no-explicit-any
  const { places = [] } = await res.json() as { places?: any[] };
  return places.map((p) => ({
    id: p.id,
    name: p.displayName?.text ?? "",
    address: p.formattedAddress ?? "",
    lat: p.location?.latitude,
    lng: p.location?.longitude,
    types: p.types ?? [],
    rating: p.rating ?? null,
  }));
}

export const queryFor = (name: string, address = "", city = "", country = "") =>
  [name, address, city, country].filter((s) => s.trim()).join(", ");
