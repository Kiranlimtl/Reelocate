import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { useCallback, useContext, useState } from 'react';
import { Button, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import ReviewCard from '@/components/ReviewCard';
import { BadgeContext, needsReview, OFFLINE, type Reel, statusText } from '@/lib/reels';
import { supabase } from '@/lib/supabase';

export default function InboxScreen() {
  const [reels, setReels] = useState<Reel[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const setBadge = useContext(BadgeContext);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('reels')
      .select(
        'id, url, status, fail_reason, caption, created_at, reel_places(id, extracted_name, city, confidence, confirmed, matches, places(name))',
      )
      .not('status', 'in', '(saved,discarded)')
      .order('created_at', { ascending: false });
    if (error) return setMessage(OFFLINE);
    const list = data as unknown as Reel[];
    setReels(list);
    setBadge(list.filter(needsReview).length);
  }, [setBadge]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  async function paste() {
    const url = (await Clipboard.getStringAsync()).trim();
    if (!url) return setMessage('Copy a reel link first, then tap Paste link.');
    setMessage(await submit(url));
    load();
  }

  const open = reels?.find((r) => r.id === openId && needsReview(r));

  return (
    <View style={styles.container}>
      <Button title="Paste link" onPress={paste} />
      {!!message && (
        <Pressable style={styles.banner} onPress={() => setMessage('')}>
          <Text>{message}</Text>
          <Text style={styles.dismiss}>Tap to dismiss</Text>
        </Pressable>
      )}
      <FlatList
        data={reels ?? []}
        keyExtractor={(r) => r.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListEmptyComponent={reels ? <Text style={styles.empty}>Nothing to review.</Text> : undefined}
        renderItem={({ item }) => {
          const places = item.reel_places.filter((p) => p.confirmed && p.places).map((p) => p.places!.name);
          return (
            <Pressable style={styles.row} disabled={!needsReview(item)} onPress={() => setOpenId(item.id)}>
              <Text numberOfLines={1} style={styles.url}>{item.url}</Text>
              <Text style={styles.status}>{statusText(item)}</Text>
              {places.length > 0 && <Text>{places.join(', ')}</Text>}
            </Pressable>
          );
        }}
      />
      {open && <ReviewCard key={open.id} reel={open} onClose={() => setOpenId(null)} onChanged={load} />}
    </View>
  );
}

// Maps the reels function's answer to the message shown in the banner (design decision 6).
async function submit(url: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('reels', { body: { url } });
  let body = data;
  if (error instanceof FunctionsHttpError) {
    if (error.context.status >= 500) return OFFLINE;
    body = await error.context.json().catch(() => null);
  } else if (error) {
    return OFFLINE;
  }
  if (body?.error === 'invalid_url') return "That's not an Instagram reel or post link.";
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

const styles = StyleSheet.create({
  container: { flex: 1, padding: 12, gap: 8 },
  banner: { backgroundColor: '#eef4ff', borderRadius: 8, padding: 12 },
  dismiss: { fontSize: 12, color: '#666', marginTop: 4 },
  empty: { textAlign: 'center', marginTop: 32, color: '#666' },
  row: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ccc', gap: 2 },
  url: { fontSize: 13, color: '#666' },
  status: { fontWeight: '600' },
});
