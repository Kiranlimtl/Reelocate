import { useEffect, useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';

export default function SettingsScreen() {
  const [email, setEmail] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? ''));
  }, []);

  return (
    <View style={styles.container}>
      <Text>Signed in as {email}</Text>
      <Button title="Sign out" onPress={() => supabase.auth.signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
});
