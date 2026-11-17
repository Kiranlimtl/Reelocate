// Reel URL -> caption, author, location tag. No official API, so we read public HTML.
export type Scraped = {
  ok: true;
  url: string;
  caption: string;
  author: string;
  locationTag: string | null;
  method: "embed" | "page";
};
export type ScrapeFail = { ok: false; url: string; failReason: "scrape_failed"; detail: string };

// Facebook's link-preview crawler: Instagram server-renders caption/meta tags for it, but sends a
// browser UA an empty JS shell (see docs/m0-findings.md). Against Instagram's ToS; personal use only.
const UA = "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)";

export function canonicalise(url: string): string | null {
  const m = url.trim().match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p)\/([A-Za-z0-9_-]+)/);
  return m ? `https://www.instagram.com/${m[1] === "p" ? "p" : "reel"}/${m[2]}/` : null;
}

export function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

// Location appears (if at all) as `"location":{... "name":"X" ...}` in embedded JSON,
// sometimes with escaped quotes. ponytail: regex over raw HTML; replace with a real parser if Instagram's shape settles.
export function findLocationTag(html: string): string | null {
  // Rendered tag link: /explore/locations/<id>/<slug>/ ... >Name<  (the bare /explore/locations/ footer link has no id)
  const link = html.match(/href="[^"]*\/explore\/locations\/\d+\/[^"]*"[^>]*>(?:\s*<[^>]+>)*\s*([^<]+?)\s*</);
  if (link) return decodeEntities(link[1]);
  for (const text of [html, html.replaceAll('\\"', '"')]) {
    const m = text.match(/"location"\s*:\s*\{[^{}]*?"name"\s*:\s*"((?:[^"\\]|\\.)*)"/);
    if (m) {
      try {
        return JSON.parse(`"${m[1]}"`) || null;
      } catch {
        return m[1] || null;
      }
    }
  }
  return null;
}

export function parseEmbed(html: string): { caption: string; author: string } | null {
  const block = html.match(/class="Caption"[^>]*>([\s\S]*?)<div class="CaptionComments"/);
  if (!block) return null;
  const author = block[1].match(/class="CaptionUsername"[^>]*>([^<]+)</)?.[1] ?? "";
  const caption = decodeEntities(
    block[1]
      .replace(/<a[^>]*class="CaptionUsername"[^>]*>[^<]*<\/a>/, "")
      .replace(/<br\s*\/?>/g, "\n")
      .replace(/<[^>]+>/g, ""),
  ).trim();
  return caption || author ? { caption, author: author.trim() } : null;
}

export function parsePage(html: string): { caption: string; author: string } | null {
  const og = html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/)?.[1];
  if (!og) return null;
  const d = decodeEntities(og);
  // "123 likes, 4 comments - author on March 3, 2024: "caption"."
  const m = d.match(/-\s*([\w.]+)\s+on\s+[^:]+:\s*"([\s\S]*)"/);
  return m ? { author: m[1], caption: m[2].trim() } : { author: "", caption: d.trim() };
}

async function get(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if (/accounts\/login/.test(res.url)) throw new Error("redirected to login");
  return await res.text();
}

export async function scrape(rawUrl: string): Promise<Scraped | ScrapeFail> {
  const url = canonicalise(rawUrl);
  if (!url) return { ok: false, url: rawUrl, failReason: "scrape_failed", detail: "not a reel URL" };
  const errors: string[] = [];
  for (const [method, target, parse] of [
    ["embed", `${url}embed/captioned/`, parseEmbed],
    ["page", url, parsePage],
  ] as const) {
    try {
      const html = await get(target);
      const parsed = parse(html);
      const locationTag = findLocationTag(html);
      if (parsed?.caption || locationTag) {
        return { ok: true, url, caption: parsed?.caption ?? "", author: parsed?.author ?? "", locationTag, method };
      }
      errors.push(`${method}: no caption/location in HTML`);
    } catch (e) {
      errors.push(`${method}: ${(e as Error).message}`);
    }
  }
  return { ok: false, url, failReason: "scrape_failed", detail: errors.join("; ") };
}
