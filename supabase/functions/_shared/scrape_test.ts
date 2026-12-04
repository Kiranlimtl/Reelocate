import { assertEquals } from "jsr:@std/assert@1";
import { canonicalise } from "./scrape.ts";

const R = "https://www.instagram.com/reel/ABC123/";

Deno.test("canonicalise: accepted forms collapse to one URL", () => {
  for (
    const u of [
      R,
      "instagram.com/reels/ABC123",
      "https://www.instagram.com/someuser/reel/ABC123/?utm_source=x",
      "https://www.instagram.com/reel/ABC123/?igsh=xyz#frag",
      "  https://instagram.com/reel/ABC123  ",
    ]
  ) assertEquals(canonicalise(u), R, u);
  assertEquals(canonicalise("https://instagram.com/p/XYZ789/"), "https://www.instagram.com/p/XYZ789/");
});

Deno.test("canonicalise: rejects non-reel URLs", () => {
  for (const u of ["https://www.instagram.com/someuser/", "https://youtube.com/shorts/abc", "", "hello"]) {
    assertEquals(canonicalise(u), null, u);
  }
});
