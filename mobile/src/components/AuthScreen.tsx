import { useState } from 'react';
import { Text, View } from 'react-native';
import { InstallPrompt } from '@/components/InstallPrompt';
import { Button, Card, Chip, Field, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { supabaseConfigured } from '@/lib/supabase';
import { colors } from '@/lib/theme';

export function AuthScreen() {
  const { signIn, signUp, startGuest } = useAuth();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const submit = async () => {
    if (mode === 'up' && !name.trim()) return setMessage({ text: 'Add your name.', error: true });
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setMessage({ text: 'Enter a valid email.', error: true });
    if (password.length < 6) return setMessage({ text: 'Password needs at least 6 characters.', error: true });
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'in') await signIn(email, password);
      else if ((await signUp(name, email, password)) === 'confirm-email') {
        setMessage({ text: 'Check your email to confirm your account, then sign in.', error: false });
        setMode('in');
      }
    } catch (e) {
      setMessage({ text: (e as Error).message, error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen title="Fitness Tracker" subtitle={mode === 'in' ? 'Welcome back. Sign in to see your workouts.' : 'Create your account. Your workouts are private to you.'}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="Sign in" active={mode === 'in'} onPress={() => { setMode('in'); setMessage(null); }} />
        <Chip label="Create account" active={mode === 'up'} onPress={() => { setMode('up'); setMessage(null); }} />
      </View>
      <Card style={{ gap: 12 }}>
        {mode === 'up' ? <Field label="Name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" placeholder="Your first name" /> : null}
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" placeholder="you@example.com" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
          textContentType={mode === 'in' ? 'password' : 'newPassword'} placeholder={mode === 'in' ? 'Your password' : 'At least 6 characters'} onSubmitEditing={submit} />
        {message ? <Text style={{ color: message.error ? colors.danger : colors.lime, fontSize: 14 }}>{message.text}</Text> : null}
        <Button label={busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'} icon={mode === 'in' ? 'log-in-outline' : 'person-add-outline'} onPress={submit} disabled={busy || !supabaseConfigured} />
        {!supabaseConfigured ? <Text style={{ color: colors.danger, fontSize: 13 }}>Accounts are not set up in this build.</Text> : null}
      </Card>
      <Button label="Continue as guest" icon="eye-outline" variant="ghost" onPress={startGuest} />
      <Text style={{ color: colors.dim, fontSize: 13, textAlign: 'center', marginTop: -6 }}>Try the app without an account. Workouts stay on this phone until you sign up.</Text>
      <InstallPrompt />
    </Screen>
  );
}
