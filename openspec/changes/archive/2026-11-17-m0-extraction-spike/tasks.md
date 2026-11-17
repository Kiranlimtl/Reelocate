# Tasks

## 1. Setup

- [x] 1.1 Install Deno and create `spike/` with a `.gitignore` covering `.env` and `spike/results.json`; verify `deno --version` runs and `git status` does not list `.env`
- [x] 1.2 Create a Google Cloud project, enable Places API (New), set a monthly budget alert and a hard daily request quota, then create an API key restricted to Places; verify the quota is visible in the console before any call is made
- [x] 1.3 Get a SoCLaaS API key from https://soclaas-api.comp.nus.edu.sg/. Note the available models and JSON-mode support in `docs/m0-findings.md`. Put `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL` and the Google key in `.env`, and commit a `.env.example` that lists the variable names; verify that one `curl` chat-completion call to SoCLaaS returns a reply and that the script exits with a clear message when a variable is missing
- [x] 1.4 Put 20 real saved reel URLs in `spike/reels.txt`, deliberately mixing tagged reels, caption-only reels, list-style reels and at least two with no place at all; verify the file has 20 lines

## 2. Scrape

- [x] 2.1 Implement `scrape.ts`: canonicalise the URL, try the embed page then the reel page meta tags, return `{caption, author, locationTag, method}` or `scrape_failed`; verify by running it on 3 URLs from `reels.txt` and reading the printed output against the reels in Instagram
- [x] 2.2 Run the scraper alone across all 20 URLs (3 s delay) and print scraped / total and how many exposed a location tag; **early gate: if fewer than 15 scrape, stop here and write up findings (task 5.2) before spending on LLM/Places**

## 3. Extract and match

- [x] 3.1 Implement `llm.ts`: send the URL, caption, hashtags, @mentions, author and unmatched tag text to the SoCLaaS OpenAI-compatible chat-completions endpoint (model from `LLM_MODEL`), then parse and validate the JSON candidates; verify on one single-place caption, one list-style caption and one no-place caption that the output is 1, several and 0 candidates
- [x] 3.2 Implement `places.ts`: Text Search with the six-field mask for `"<name>, <city>, <country>"`; verify the response for a known venue contains id, name, address, coordinates, types and rating and nothing else
- [x] 3.3 Implement `decide.ts` (name normalisation, strong-match, threshold decision, Google-type → category mapping) with a `decide_test.ts` covering: confident + one match → auto-save, low confidence → review, several matches → review, no matches → review, `restaurant` → Food, unknown type → Other; verify `deno test spike/` passes

## 4. End-to-end run

- [x] 4.1 Implement `run.ts` wiring scrape → tag-first Places → LLM fallback → Places per candidate → decide, writing `spike/results.json` and printing a per-reel table (method, source, candidates, confidence, matched place, decision or fail reason); verify tagged reels that resolve show no LLM call
- [x] 4.2 Run all 20 reels and hand-score each row as correct / wrong / correctly-rejected; verify every reel in `reels.txt` appears in the results

## 5. Findings and gate

- [x] 5.1 Adjust the prompt, strong-match rule or threshold if the misses show an obvious pattern and re-run once; verify the before/after hit rate is noted
- [x] 5.2 Write `docs/m0-findings.md`: scrape rate, which scrape method worked, whether location tags are exposed, hit rate (excluding reels that name no place), chosen threshold, actual API spend, and a go / no-go on the exit gate (≥ 15/20 scraped and acceptable hit rate); verify the document states the go / no-go explicitly
