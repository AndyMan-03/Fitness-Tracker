import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

type Auth = {
  ready: boolean;
  session: Session | null;
  /** Using the app without an account; workouts stay on this device only. */
  guest: boolean;
  name: string;
  startGuest: () => void;
  endGuest: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<'signed-in' | 'confirm-email'>;
  signOut: () => Promise<void>;
};

const GUEST_KEY = 'repwise.guest';

const AuthContext = createContext<Auth | null>(null);

const friendly = (message: string) =>
  /invalid login/i.test(message) ? 'Wrong email or password.'
  : /already registered/i.test(message) ? 'That email already has an account. Sign in instead.'
  : /fetch|network/i.test(message) ? "Can't reach the server. Check your connection."
  : message;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [guest, setGuest] = useState(false);

  useEffect(() => {
    Promise.all([supabase.auth.getSession(), AsyncStorage.getItem(GUEST_KEY)]).then(([{ data }, g]) => {
      setSession(data.session);
      setGuest(!data.session && g === '1');
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) { setGuest(false); AsyncStorage.removeItem(GUEST_KEY); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<Auth>(() => ({
    ready,
    session,
    guest,
    startGuest() { setGuest(true); AsyncStorage.setItem(GUEST_KEY, '1'); },
    endGuest() { setGuest(false); AsyncStorage.removeItem(GUEST_KEY); },
    name: (session?.user.user_metadata?.name as string | undefined)?.trim() || session?.user.email?.split('@')[0] || '',
    async signIn(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(friendly(error.message));
    },
    async signUp(name, email, password) {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() } } });
      if (error) throw new Error(friendly(error.message));
      return data.session ? 'signed-in' : 'confirm-email';
    },
    async signOut() {
      await supabase.auth.signOut({ scope: 'local' });
    },
  }), [ready, session, guest]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
