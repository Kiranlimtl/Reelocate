# M0 Extraction Spike — Findings

Nov 17, 2026. **Verdict: GO.** Scraping works, all 15 auto-saved places were checked by hand and are correct, and the hit rate is well above 80%.

## Sample

20 saved links in `spike/reels.txt`: 18 reels and 2 `/p/` posts. All 20 are Singapore food spots.

## Scraping: 20 / 20 ✅ (gate: ≥ 15)

| Attempt | Result |
| --- | --- |
| Normal browser user agent, embed page and reel page | 0/20. HTTP 200, but an empty JavaScript app shell with no caption data |
| `facebookexternalhit/1.1` (Facebook's link-preview crawler) | **20/20.** The embed page carries the caption block (17 reels); the reel page carries `og:description` with the full caption (3 reels) |

- **The location tag is exposed on 0/20.** Either these reels have none or the crawler page leaves it out. In practice the "tag first" path (story B1) is dead, and every reel goes through the LLM. That's fine, because the LLM is free, and most captions name the place in a 📍 line or include an address.
- **Terms of service:** posing as the crawler goes against Instagram's terms. You approved it for personal use. Revisit this before any public launch (MVP spec, Risks).
- **Still untested:** nothing for scraping. Checked 2026-12-04 from Supabase Edge Functions (Tokyo, `ap-northeast-1`): 5/5 of the first `spike/reels.txt` reels returned a caption (1 via page, 4 via embed), with the same crawler UA. Throwaway `scrape-check` function deleted afterwards.

## APIs

- **SoCLaaS:** `https://soclaas-api.comp.nus.edu.sg/v1`, OpenAI-compatible. `default` resolves to `qwen3.6:35b`. When prompted for JSON it returns clean JSON, so it works without a JSON mode. It also offers `qwen3-vl:32b` (vision), relevant to screenshot input and the video-frame idea for later.
- **Google Places API (New):** Text Search with the 6-field mask works. Spend so far is $0, inside the free allowance, with the project spend cap set to $0.

## Results

| Run | Auto-saved | Review | No place | Clearly wrong auto-saves |
| --- | --- | --- | --- | --- |
| 1: first prompt | 13 | 9 | 2 | ≥ 2 (Super Gepuk → Tampines branch, but the reel says Yishun; 49 Seats → Centrepoint, but the caption gives Holland Village) |
| 2: after tuning | **15** | 5 | 2 | 0 found |

**Tuning between runs:**
1. The name match ignores spaces ("Baoer Cafe" now matches "Bao Er Cafe").
2. The LLM returns an `address` hint (street, mall or hawker centre) that is added to the Places query. This fixed the wrong branches: both Noci Bakehouse reels now land on their own branch (Suntec and Orchard Gateway).
3. The prompt keeps only venues the reel features, not ones mentioned in passing (Koji, where the chef used to work, dropped to confidence 0.3), and never lists the same venue twice.

**Hit rate (hand-checked).** 15 reels name a specific place that's on Google Maps. 14 of them were auto-saved to the correct venue (checked by hand), which makes **14/15 ≈ 93%** (target 80%). The miss: the LLM named Super Gepuk "Super SHIOK Ayam Gepuk" after the caption's headline, so it went to review instead of being auto-saved. That's a safe miss, not a wrong pin.

The remaining 5 are excluded from the metric, and each landed in the right bucket:
- No place named: the HKM taste test (the stalls are only in the photos) and the solo brunch reel.
- Vague: the "biggest record store in singapore" reel.
- Not a public place on Google Maps: Patisserie by Chloe (home-based) and Outback Haus (home bar).

## Decisions carried into M1

- **Threshold stays at 0.8.** Every correct match came back at ≥ 0.8, and the vague or passing mentions came back at 0.3–0.5.
- **Always ask the LLM for an address hint and put it in the Places query.** This is the biggest accuracy gain.
- **Expect chains with several branches in Needs Review** when the caption gives no address. That's working as intended.
- **Known gaps:**
  - Places that are only in a carousel's photos need image input (`qwen3-vl`), which is listed under "later ideas".
  - Home-based businesses can't become map pins.
