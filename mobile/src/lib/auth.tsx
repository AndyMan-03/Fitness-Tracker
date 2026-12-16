import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { supabase } from './supabase';

type Auth = {
  ready: boolean;
  session: Session | null;
  name: string;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<'signed-in' | 'confirm-email'>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<Auth | null>(null);

const friendly = (message: string) =>
  /invalid login/i.test(message) ? 'Wrong email or password.'
  : /already registered/i.test(message) ? 'That email already has an account. Sign in instead.'
  : /fetch|network/i.test(message) ? "Can't reach the server. Check your connection."
  : message;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setReady(true); });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<Auth>(() => ({
    ready,
    session,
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
  }), [ready, session]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
