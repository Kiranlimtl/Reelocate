import { FunctionsHttpError } from '@supabase/supabase-js';
import { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { type Match, OFFLINE, type Reel, REVIEWABLE, statusText } from '@/lib/reels';
import { supabase } from '@/lib/supabase';

type Props = {
  reel: Reel;
  onClose: () => void;
  /** The reel changed on the server; reload the list. */
  onChanged: () => Promise<void>;
};

export default function ReviewCard({ reel, onClose, onChanged }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const open = reel.reel_places.filter((c) => !c.confirmed);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch {
      setMessage(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  const pick = (candidateId: string | null, match: Match) =>
    run(async () => {
      const { data, error } = await supabase.rpc('confirm_place', {
        p_reel_id: reel.id,
        p_candidate_id: candidateId,
        p_match: match,
      });
      if (error) {
        // P0001 = confirm_place refused: this card is out of date (already resolved, or being re-run).
        if (error.code !== 'P0001') return setMessage(OFFLINE);
        setMessage('This reel has changed. Close it and try again.');
        return onChanged();
      }
      if (data === 'saved') onClose();
      await onChanged();
    });

  const discard = () =>
    run(async () => {
      const { error } = await supabase
        .from('reels')
        .update({ status: 'discarded' })
        .eq('id', reel.id)
        .in('status', REVIEWABLE);
      if (error) return setMessage(OFFLINE);
      onClose();
      await onChanged();
    });

  const askDiscard = () =>
    Alert.alert('Discard this reel?', "It won't be imported again. Places it already saved stay on the map.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: discard },
    ]);

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.fill}>
          <KeyboardAvoidingView style={styles.fill} behavior="padding">
            <View style={styles.head}>
              <Text style={styles.title}>{statusText(reel)}</Text>
              <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
                <Text style={styles.close}>✕</Text>
              </Pressable>
            </View>
            {!!message && <Text style={styles.banner}>{message}</Text>}
            <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
              {!!reel.caption && <Text numberOfLines={5} style={styles.caption}>{reel.caption}</Text>}
              <Pressable onPress={() => Linking.openURL(reel.url)} accessibilityRole="link">
                <Text style={styles.link}>Open in Instagram</Text>
              </Pressable>

              {open.map((c) => (
                <View key={c.id} style={styles.section}>
                  <Text style={styles.name}>
                    {c.extracted_name}
                    {c.confidence != null && ` · ${Math.round(c.confidence * 100)}%`}
                  </Text>
                  <Matches matches={c.matches ?? []} busy={busy} onPick={(m) => pick(c.id, m)} />
                  <Search
                    initial={[c.extracted_name, c.city].filter(Boolean).join(', ')}
                    busy={busy}
                    onPick={(m) => pick(c.id, m)}
                  />
                </View>
              ))}
              {open.length === 0 && (
                <View style={styles.section}>
                  <Search initial="" busy={busy} onPick={(m) => pick(null, m)} />
                </View>
              )}

              <Pressable style={styles.discard} disabled={busy} onPress={askDiscard} accessibilityRole="button">
                <Text style={styles.discardText}>Discard reel</Text>
              </Pressable>
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

function Matches({ matches, busy, onPick }: { matches: Match[]; busy: boolean; onPick: (m: Match) => void }) {
  return matches.map((m) => (
    <Pressable
      key={m.id}
      style={[styles.match, busy && styles.dim]}
      disabled={busy}
      onPress={() => onPick(m)}
      accessibilityRole="button"
    >
      <Text style={styles.matchName}>{m.name}{m.rating != null && ` · ★ ${m.rating}`}</Text>
      <Text style={styles.address}>{m.address}</Text>
    </Pressable>
  ));
}

// Runs only on submit: every search is a billable Places call.
function Search({ initial, busy, onPick }: { initial: string; busy: boolean; onPick: (m: Match) => void }) {
  const [query, setQuery] = useState(initial);
  const [results, setResults] = useState<Match[]>([]);
  const [message, setMessage] = useState('');
  const [searching, setSearching] = useState(false);

  async function search() {
    const text = query.trim();
    if (!text || searching) return;
    setSearching(true);
    setMessage('');
    setResults([]);
    const { data, error } = await supabase.functions.invoke('reels/search', { body: { query: text } });
    setSearching(false);
    if (error) return setMessage(error instanceof FunctionsHttpError ? 'Search failed. Try again later.' : OFFLINE);
    setResults(data.results);
    if (!data.results.length) setMessage(`No place found for "${text}".`);
  }

  return (
    <View style={styles.searchBox}>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder="Search place and city"
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={search}
          returnKeyType="search"
          maxLength={200}
        />
        <Pressable style={styles.searchButton} disabled={searching} onPress={search} accessibilityRole="button">
          <Text style={styles.searchText}>{searching ? '…' : 'Search'}</Text>
        </Pressable>
      </View>
      {!!message && <Text>{message}</Text>}
      <Matches matches={results} busy={busy} onPick={onPick} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: '#fff' },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16 },
  title: { fontSize: 18, fontWeight: '700', flex: 1 },
  close: { fontSize: 18, color: '#666' },
  banner: { backgroundColor: '#eef4ff', padding: 12, marginHorizontal: 16, borderRadius: 8 },
  body: { padding: 16, paddingTop: 0, gap: 12 },
  caption: { color: '#444' },
  link: { color: '#2196F3', fontWeight: '600' },
  section: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#ccc' },
  name: { fontSize: 16, fontWeight: '600' },
  match: { backgroundColor: '#f3f5f8', borderRadius: 8, padding: 12, gap: 2 },
  dim: { opacity: 0.5 },
  matchName: { fontWeight: '600' },
  address: { fontSize: 13, color: '#666' },
  searchBox: { gap: 8 },
  searchRow: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ccc', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  searchButton: { backgroundColor: '#2196F3', borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  searchText: { color: '#fff', fontWeight: '600' },
  discard: { padding: 14, alignItems: 'center', marginTop: 8 },
  discardText: { color: '#c62828', fontWeight: '600' },
});
