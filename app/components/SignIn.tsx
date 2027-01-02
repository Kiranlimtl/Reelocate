import { useState } from 'react';
import { Button, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { supabase } from '@/lib/supabase';

const MESSAGES: Record<string, string> = {
  invalid_credentials: 'Email or password is wrong',
  user_already_exists: 'That email is already registered',
  weak_password: 'Password must be at least 8 characters',
};

export default function SignIn({ note }: { note?: string }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(create: boolean) {
    if (create && password.length < 8) return setMessage(MESSAGES.weak_password);
    setBusy(true);
    setMessage('');
    const creds = { email: email.trim(), password };
    const { error } = create ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    setBusy(false);
    // On success the root layout's auth listener swaps this screen out.
    if (error) setMessage(MESSAGES[error.code ?? ''] ?? error.message);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Reelocate</Text>
      {!!note && <Text style={styles.note}>{note}</Text>}
      <TextInput style={styles.input} placeholder="Email" value={email} onChangeText={setEmail}
        autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
      <TextInput style={styles.input} placeholder="Password" value={password} onChangeText={setPassword}
        secureTextEntry autoComplete="password" />
      {!!message && <Text style={styles.error}>{message}</Text>}
      <View style={styles.buttons}>
        <Button title="Sign in" onPress={() => submit(false)} disabled={busy} />
        <Button title="Create account" onPress={() => submit(true)} disabled={busy} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  title: { fontSize: 28, fontWeight: '600', textAlign: 'center', marginBottom: 12 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12, fontSize: 16 },
  note: { backgroundColor: '#eef4ff', borderRadius: 8, padding: 12 },
  error: { color: '#c00' },
  buttons: { gap: 8, marginTop: 8 },
});
