import type { Session } from '@supabase/supabase-js';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import SignIn from '@/components/SignIn';
import { supabase } from '@/lib/supabase';
import { useShare } from '@/lib/useShare';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const { hold, saving, waiting } = useShare(session);

  useEffect(() => {
    // Fires INITIAL_SESSION first with the stored session (or null).
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return null;
  if (!session) return <SignIn note={waiting ? 'Sign in to save the reel you shared.' : undefined} />;
  return (
    <>
      {!hold && <Stack screenOptions={{ headerShown: false }} />}
      {(hold || saving) && (
        <View style={styles.saving}>
          <ActivityIndicator size="large" />
          <Text>Saving…</Text>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  saving: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', gap: 12,
  },
});
