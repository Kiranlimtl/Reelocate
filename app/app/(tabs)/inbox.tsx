import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { useCallback, useState } from 'react';
import { Button, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';

type Reel = {
  id: string;
  url: string;
  status: string;
  fail_reason: string | null;
  created_at: string;
  reel_places: { confirmed: boolean; places: { name: string } | null }[];
};

export default function InboxScreen() {
  const [reels, setReels] = useState<Reel[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('reels')
      .select('id, url, status, fail_reason, created_at, reel_places(confirmed, places(name))')
      .order('created_at', { ascending: false });
    if (error) setMessage("Couldn't reach the server. Try again.");
    else setReels(data as unknown as Reel[]);
  }, []);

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
        data={reels}
        keyExtractor={(r) => r.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
        ListEmptyComponent={<Text style={styles.empty}>No reels yet.</Text>}
        renderItem={({ item }) => {
          const places = item.reel_places.filter((p) => p.confirmed && p.places).map((p) => p.places!.name);
          return (
            <View style={styles.row}>
              <Text numberOfLines={1} style={styles.url}>{item.url}</Text>
              <Text style={styles.status}>
                {item.status}{item.fail_reason ? ` — ${item.fail_reason}` : ''}
              </Text>
              {places.length > 0 && <Text>{places.join(', ')}</Text>}
            </View>
          );
        }}
      />
    </View>
  );
}

// Maps the reels function's answer to the message shown in the banner (design decision 6).
async function submit(url: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('reels', { body: { url } });
  let body = data;
  if (error instanceof FunctionsHttpError) {
    if (error.context.status >= 500) return "Couldn't reach the server. Try again.";
    body = await error.context.json().catch(() => null);
  } else if (error) {
    return "Couldn't reach the server. Try again.";
  }
  if (body?.error === 'invalid_url') return "That's not an Instagram reel or post link.";
  if (body?.error === 'already_saved') {
    let names = '';
    if (body.place_ids?.length) {
      const { data: places } = await supabase.from('places').select('name').in('id', body.place_ids);
      names = (places ?? []).map((p) => p.name).join(', ');
    }
    return `Already saved — ${body.status}${names ? ` — ${names}` : ''}`;
  }
  if (body?.reel_id) return 'Saved, finding location…';
  return "Couldn't reach the server. Try again.";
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
