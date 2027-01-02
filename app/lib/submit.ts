import { FunctionsHttpError } from '@supabase/supabase-js';

import { OFFLINE } from '@/lib/reels';
import { supabase } from '@/lib/supabase';

export const NOT_A_REEL = "That's not an Instagram reel or post link.";

// Submits a link for the signed-in user and returns the message to show (Paste link and the share sheet).
// The limit covers everything, including a session refresh that would keep retrying offline.
export function submit(url: string): Promise<string> {
  return Promise.race([request(url), new Promise<string>((resolve) => setTimeout(() => resolve(OFFLINE), 10_000))]);
}

async function request(url: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('reels', { body: { url } });
  let body = data;
  if (error instanceof FunctionsHttpError) {
    if (error.context.status >= 500) return OFFLINE;
    body = await error.context.json().catch(() => null);
  } else if (error) {
    return OFFLINE;
  }
  if (body?.error === 'invalid_url') return NOT_A_REEL;
  if (body?.error === 'already_saved') {
    if (body.status === 'discarded') return 'You discarded this reel earlier.';
    let names = '';
    if (body.place_ids?.length) {
      const { data: places } = await supabase.from('places').select('name').in('id', body.place_ids);
      names = (places ?? []).map((p) => p.name).join(', ');
    }
    return `Already saved — ${body.status}${names ? ` — ${names}` : ''}`;
  }
  if (body?.reel_id) return 'Saved, finding location…';
  return OFFLINE;
}
