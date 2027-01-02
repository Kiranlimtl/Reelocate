import type { Session } from '@supabase/supabase-js';
import { parseShareIntent, ShareIntentModule } from 'expo-share-intent';
import { useEffect, useRef, useState } from 'react';
import { AppState, BackHandler, Platform, ToastAndroid } from 'react-native';

import { OFFLINE } from '@/lib/reels';
import { NOT_A_REEL, submit } from '@/lib/submit';

const native = Platform.OS === 'android' ? ShareIntentModule : null;

/** Submits links shared to the app, then returns the user to the app they came from. */
export function useShare(session: Session | null | undefined) {
  const [queue, setQueue] = useState<(string | null)[]>([]); // shared links, null when the text had none
  const [running, setRunning] = useState(0);
  const inFlight = useRef(0);
  const left = useRef(false); // sent the user back at least once
  const stay = useRef(false); // signed out when it was shared: stay in the app after sign-in
  // Opened only for a share: keep the tabs unmounted, or the Map's location prompts would cover the return.
  const [hold, setHold] = useState(() => !!native?.hasShareIntent(''));

  // Listens to the module itself: the library's hook keeps one share at a time, so a quick second one is lost.
  useEffect(() => {
    if (!native) return;
    const subs = [
      native.addListener('onChange', (e) => {
        const { webUrl } = parseShareIntent(e.value, {});
        setQueue((q) => [...q, webUrl ?? null]);
      }),
      native.addListener('onError', () => setHold(false)), // nothing usable was shared
      AppState.addEventListener('change', (s) => {
        if (s !== 'active') return;
        native.getShareIntent('');
        // Back in the app after leaving. Give another share a moment to arrive before showing the tabs.
        if (left.current) setTimeout(() => inFlight.current === 0 && setHold(false), 500);
      }),
    ];
    native.getShareIntent(''); // the share that started the app
    return () => subs.forEach((s) => s.remove());
  }, []);

  useEffect(() => {
    if (session === undefined || !queue.length) return;
    const last = queue[queue.length - 1];
    if (session === null && last) {
      stay.current = true;
      return;
    }
    const todo = stay.current ? [last] : queue; // shared while signed out: only the latest counts
    const leave = !stay.current;
    stay.current = false;
    setQueue([]);
    for (const link of todo) handle(link, leave);
  }, [session, queue]);

  async function handle(link: string | null, leave: boolean) {
    setRunning(++inFlight.current);
    const message = link ? await submit(link).catch(() => OFFLINE) : NOT_A_REEL;
    ToastAndroid.show(
      message === OFFLINE ? "Couldn't reach the server. Share the reel again." : message,
      ToastAndroid.LONG,
    );
    setRunning(--inFlight.current);
    if (!leave) setHold(false);
    else if (inFlight.current === 0) {
      left.current = true;
      BackHandler.exitApp();
    }
  }

  return { hold, saving: running > 0, waiting: session === null && queue.length > 0 };
}
