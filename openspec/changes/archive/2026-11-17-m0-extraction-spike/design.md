# Design

## Context

Greenfield repo: only `docs/` and `openspec/` exist. See proposal.md for why this runs before anything else. The spike is throwaway as a program but its pipeline functions are meant to be lifted into a Supabase Edge Function in `m1-backend-pipeline`.

## Goals / Non-Goals

**Goals:**
- Answer three questions with real data: can a server read reels at all, is the location tag exposed, and how often does the pipeline land on the right place.
- Keep pipeline logic portable to Edge Functions.

**Non-Goals:**
- Robustness, retries, concurrency, persistence, a nice CLI. It runs 20 URLs once (and again after tweaks).

## Decisions

1. **Deno + TypeScript, zero dependencies, `fetch` only.** Supabase Edge Functions run on Deno, so the functions move over unchanged. Alternative: Node — works, but adds a port step in M1 for nothing.
2. **One file per stage, pure functions.** `scrape.ts`, `llm.ts`, `places.ts`, `decide.ts` (threshold + strong-match + category mapping), `run.ts` (loop + report). `decide.ts` has no I/O so it can be unit-tested. No classes, no interfaces beyond plain types.
3. **Scrape methods tried in order, first success wins, method recorded per reel.** (a) the reel's embed page (`/embed/captioned/`), (b) the reel page's Open Graph / JSON-LD meta tags. Which one works, and whether either exposes the location tag, is exactly what the spike is for — so both are implemented and the report shows which was used. Alternative: headless browser or a paid scraping API — only considered if both fail the exit gate.
4. **Sequential with a fixed delay (~3 s) between reels.** 20 URLs take a minute; concurrency only raises the block risk.
5. **LLM: NUS SoC LLM API (SoCLaaS, https://soclaas-api.comp.nus.edu.sg/), called over raw `fetch` using its OpenAI-compatible Chat Completions endpoint.** Free for SoC students, so the LLM cost guardrail drops to $0. Base URL, API key and model name come from `.env` (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`), so switching providers later is a config change, not a code change. At implementation time, check the SoCLaaS docs for which models are offered and whether `response_format` JSON mode is supported. Don't assume any of these. If JSON mode isn't supported, ask for JSON in the prompt and parse the first JSON array in the reply. Either way, hand-written checks validate the output (it must be an array with the required keys, and every confidence must be between 0 and 1). Invalid output goes to needs-review. Alternative: Claude Haiku or Gemini Flash, which cost money and aren't needed while the free school API works.
6. **Places: Places API (New) Text Search with a field mask** of id, displayName, formattedAddress, location, types, rating. Query is `"<name>, <city>, <country>"`. Verify at implementation time which billing SKU `rating` falls in; if it bumps the tier, note the cost in findings rather than dropping it (the MVP needs the rating).
7. **"Strong match" definition (starting point, tuned in the spike):** a Google result whose normalised name (lowercase, punctuation/diacritics stripped) contains or is contained by the normalised candidate name. Auto-save needs exactly one such result. Alternative: trust Google's top result — rejected, it always returns *something* for vague queries.
8. **Inputs/outputs are files.** `spike/reels.txt` (one URL per line) in, `spike/results.json` out plus a console table. Hand-scoring goes in `docs/m0-findings.md`. `.env`, `results.json` are gitignored.

## Risks / Trade-offs

- [Instagram serves a login wall to server requests] → That is the finding. Record it, try from a residential IP vs. a cloud IP if possible (Edge Functions run from cloud IPs), and stop at the gate.
- [Location tag not present in any public HTML] → B1's "tag first" path would be dead; record it. The LLM path still covers those reels, at slightly higher cost.
- [Works locally but not from Supabase's IPs] → Not testable here; called out as the first thing `m1-backend-pipeline` must verify.
- [Google bills unexpectedly] → Quota and budget cap are a setup task that precedes the first Places call.
- [20 reels is a small sample] → Accepted; the real measurement is the M4 bulk import.

## Open Questions

- Threshold stays at 0.8 or moves — decided from the spike results, recorded in findings; no effect on tasks.
