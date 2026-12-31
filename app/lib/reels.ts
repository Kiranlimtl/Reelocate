import { createContext } from 'react';

// A Google place as the backend returns it, stored in reel_places.matches or found by search.
export type Match = {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  rating: number | null;
  category: string;
};
export type Candidate = {
  id: string;
  extracted_name: string;
  city: string | null;
  confidence: number | null;
  confirmed: boolean;
  matches: Match[] | null;
  places: { name: string } | null;
};
export type Reel = {
  id: string;
  url: string;
  status: string;
  fail_reason: string | null;
  caption: string | null;
  created_at: string;
  reel_places: Candidate[];
};

export const OFFLINE = "Couldn't reach the server. Try again.";
export const REVIEWABLE = ['needs_review', 'failed'];
export const needsReview = (r: { status: string }) => REVIEWABLE.includes(r.status);

const REASONS: Record<string, string> = {
  scrape_failed: "Couldn't read reel",
  no_place_found: 'No place mentioned',
  pipeline_error: 'Something went wrong',
  llm_invalid: "Couldn't work out the place",
};

export function statusText(r: { status: string; fail_reason: string | null }): string {
  if (!needsReview(r)) return 'Finding location…';
  return REASONS[r.fail_reason ?? ''] ?? 'Not sure which place';
}

// The tab layout owns the badge count; the Inbox sets it from its own list (m3-review-inbox design decision 7).
export const BadgeContext = createContext<(count: number) => void>(() => {});

// Self-check: node --experimental-strip-types lib/reels.ts
if (typeof process !== 'undefined' && process.argv?.[1]?.endsWith('reels.ts')) {
  const check = (status: string, fail_reason: string | null, want: string) => {
    const got = statusText({ status, fail_reason });
    if (got !== want) throw new Error(`${status}/${fail_reason}: ${got}`);
  };
  check('failed', 'scrape_failed', "Couldn't read reel");
  check('failed', 'no_place_found', 'No place mentioned');
  check('failed', 'pipeline_error', 'Something went wrong');
  check('needs_review', 'llm_invalid', "Couldn't work out the place");
  check('needs_review', null, 'Not sure which place');
  check('queued', null, 'Finding location…');
  check('processing', 'scrape_failed', 'Finding location…'); // re-queued by hand, old reason still set
  console.log('reels ok');
}
