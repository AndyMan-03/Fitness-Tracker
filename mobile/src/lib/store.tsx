import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { confirm, unlockAudio } from './platform';
import { EMPTY_PROFILE, newerProfile, parseProfile, type Profile } from './profile';
import { ACHIEVEMENTS, fmt, lastSetFor, newestFirst, progressSnapshot, type Workout } from './stats';
import { supabase } from './supabase';
import { changedIds, chunks, mergeRemote, rowsFor, type RemoteRow } from './sync';

/** Pre-account installs and guest mode keep everything under these keys; the first account to sign in on the device adopts them. */
const LEGACY = { workouts: 'repwise.workouts', settings: 'repwise.settings', profile: 'repwise.profile' };
export const LIVE_KEY = 'repwise.live';
const keysFor = (userId: string) => ({
  workouts: `repwise.${userId}.workouts`,
  settings: `repwise.${userId}.settings`,
  pending: `repwise.${userId}.pending`,
  profile: `repwise.${userId}.profile`,
});
const GUEST_KEYS = { ...LEGACY, pending: 'repwise.guest.pending' };

export type SyncState = 'syncing' | 'synced' | 'offline' | 'guest';

export type Unit = 'lb' | 'kg';
export type Settings = { unit: Unit; restDefault: number; lastHealthImport: string | null };
/** `target` and `rest` come from library plans: the plan's rep/time goal and rest seconds after the set. */
export type LiveSet = { id: string; exercise: string; reps: string; weight: string; done: boolean; target?: string; rest?: number };
export type LiveSetDraft = Omit<LiveSet, 'id' | 'done'>;
export type Live = { title: string; startedAt: number; restEndsAt: number | null; restTotal: number; sets: LiveSet[] };
export type Celebration = { id: number; message: string; confetti: boolean };
export type WorkoutInput = Pick<Workout, 'title' | 'performedOn' | 'duration' | 'sets' | 'notes'>;

const DEFAULT_SETTINGS: Settings = { unit: 'lb', restDefault: 90, lastHealthImport: null };

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** `userId` is null in guest mode: workouts stay on this device and nothing syncs. */
function useStoreValue(userId: string | null) {
  const KEYS = useMemo(() => (userId ? keysFor(userId) : GUEST_KEYS), [userId]);
  const [loaded, setLoaded] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const profileRef = useRef(profile);
  const [live, setLiveState] = useState<Live | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const [syncState, setSyncState] = useState<SyncState>(userId ? 'syncing' : 'guest');
  const [pendingCount, setPendingCount] = useState(0);
  const workoutsRef = useRef(workouts);
  /** Workout ids with local changes not yet on the server, mapped to the edit generation that last touched them. */
  const pendingRef = useRef(new Map<string, number>());
  const generation = useRef(0);
  const flushing = useRef(false);

  const savePending = useCallback(() => {
    setPendingCount(pendingRef.current.size);
    AsyncStorage.setItem(KEYS.pending, JSON.stringify([...pendingRef.current.keys()]));
  }, [KEYS]);

  const storeLocal = useCallback((next: Workout[]) => {
    const sorted = newestFirst(next);
    workoutsRef.current = sorted;
    setWorkouts(sorted);
    AsyncStorage.setItem(KEYS.workouts, JSON.stringify(sorted));
    return sorted;
  }, [KEYS]);

  const storeProfile = useCallback((next: Profile) => {
    profileRef.current = next;
    setProfile(next);
    AsyncStorage.setItem(KEYS.profile, JSON.stringify(next));
  }, [KEYS]);

  const pushProfile = useCallback(async (next: Profile) => {
    if (userId) await supabase.auth.updateUser({ data: { profile: next } });
  }, [userId]);

  /** Keeps whichever profile copy was edited last: this device's or the account's. */
  const syncProfile = useCallback(async () => {
    if (!userId) return;
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) return;
    const remote = parseProfile(data.user.user_metadata?.profile) ?? EMPTY_PROFILE;
    const local = profileRef.current;
    if (newerProfile(local, remote) === remote) { if (remote.updatedAt !== local.updatedAt) storeProfile(remote); }
    else await pushProfile(local);
  }, [pushProfile, storeProfile, userId]);

  /** Sends unsent changes to the server. Edits made while a send is in flight stay pending for the next one. */
  const flush = useCallback(async () => {
    if (!userId || flushing.current) return;
    flushing.current = true;
    try {
      while (pendingRef.current.size) {
        setSyncState('syncing');
        const sent = new Map(pendingRef.current);
        try {
          for (const batch of chunks([...sent.keys()], 500)) {
            const { error } = await supabase.from('workouts').upsert(rowsFor(workoutsRef.current, batch, userId), { onConflict: 'user_id,id' });
            if (error) throw error;
          }
        } catch {
          setSyncState('offline');
          return;
        }
        for (const [id, gen] of sent) if (pendingRef.current.get(id) === gen) pendingRef.current.delete(id);
        savePending();
        setSyncState('synced');
      }
    } finally {
      flushing.current = false;
    }
  }, [savePending, userId]);

  /** Pushes local changes, then pulls everything from the server and merges it in. */
  const sync = useCallback(async () => {
    if (!userId) return;
    syncProfile();
    await flush();
    if (pendingRef.current.size) return;
    setSyncState('syncing');
    const rows: RemoteRow[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from('workouts').select('id, data, deleted').range(from, from + 999);
      if (error) { setSyncState('offline'); return; }
      rows.push(...(data as RemoteRow[]));
      if (data.length < 1000) break;
    }
    storeLocal(mergeRemote(workoutsRef.current, rows, new Set(pendingRef.current.keys())));
    setSyncState('synced');
  }, [flush, storeLocal, syncProfile, userId]);

  const persistWorkouts = useCallback((next: Workout[]) => {
    const ids = changedIds(workoutsRef.current, next);
    const sorted = storeLocal(next);
    if (ids.length && userId) {
      const gen = ++generation.current;
      for (const id of ids) pendingRef.current.set(id, gen);
      savePending();
      flush();
    }
    return sorted;
  }, [flush, savePending, storeLocal, userId]);

  useEffect(() => {
    (async () => {
      const [[, w], [, s], [, p], [, l], [, legacyW], [, legacyS], [, pr], [, legacyP]] = await AsyncStorage.multiGet([
        KEYS.workouts, KEYS.settings, KEYS.pending, LIVE_KEY, LEGACY.workouts, LEGACY.settings, KEYS.profile, LEGACY.profile,
      ]);
      let savedProfile = parseProfile(pr ? JSON.parse(pr) : null) ?? EMPTY_PROFILE;
      if (legacyP && userId) {
        savedProfile = newerProfile(savedProfile, parseProfile(JSON.parse(legacyP)) ?? EMPTY_PROFILE);
        await AsyncStorage.removeItem(LEGACY.profile);
      }
      storeProfile(savedProfile);
      let local: Workout[] = w ? JSON.parse(w) : [];
      const pending: string[] = p ? JSON.parse(p) : [];
      if (legacyW && userId) {
        const adopted: Workout[] = JSON.parse(legacyW);
        const known = new Set(local.map((x) => x.id));
        local = [...local, ...adopted.filter((x) => !known.has(x.id))];
        pending.push(...adopted.map((x) => x.id));
        await AsyncStorage.multiRemove([LEGACY.workouts, LEGACY.settings]);
      }
      const savedSettings = s ?? legacyS;
      for (const id of pending) pendingRef.current.set(id, 0);
      storeLocal(local);
      if (savedSettings) {
        const merged = { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettings) };
        setSettings(merged);
        if (!s) AsyncStorage.setItem(KEYS.settings, JSON.stringify(merged));
      }
      if (l) setLiveState(JSON.parse(l));
      savePending();
      setLoaded(true);
      sync();
    })();
  }, [KEYS, savePending, storeLocal, storeProfile, sync, userId]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => { if (state === 'active') sync(); });
    const online = () => sync();
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', online);
    return () => {
      sub.remove();
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', online);
    };
  }, [sync]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEYS.settings, JSON.stringify(next));
      return next;
    });
  }, [KEYS]);

  const updateProfile = useCallback((patch: Partial<Omit<Profile, 'updatedAt'>>) => {
    const next = { ...profileRef.current, ...patch, updatedAt: new Date().toISOString() };
    storeProfile(next);
    pushProfile(next).catch(() => {});
  }, [pushProfile, storeProfile]);

  const setLive = useCallback((next: Live | null | ((prev: Live | null) => Live | null)) => {
    setLiveState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      if (value) AsyncStorage.setItem(LIVE_KEY, JSON.stringify(value));
      else AsyncStorage.removeItem(LIVE_KEY);
      return value;
    });
  }, []);

  const celebrate = useCallback((message: string, confetti = false) => {
    setCelebration({ id: Date.now(), message, confetti });
  }, []);

  const unit = settings.unit;
  const announce = useCallback(
    (before: Workout[], after: Workout[], workoutId: string, fallback: string) => {
      const a = progressSnapshot(before), b = progressSnapshot(after);
      const messages: string[] = [];
      const prs = b.prs.get(workoutId);
      if (prs) messages.push(`New PR! ${prs.map((p) => `${p.name} ${p.weighted ? `${fmt(p.weight, 2)} ${unit}` : `${p.reps} reps`}`).join(', ')}`);
      if (b.level.level > a.level.level) messages.push(`Level up! You're level ${b.level.level}`);
      const badges = ACHIEVEMENTS.filter((x) => b.unlocked.has(x.id) && !a.unlocked.has(x.id));
      if (badges.length) messages.push(`${badges.map((x) => `${x.icon} ${x.name}`).join(', ')} unlocked`);
      celebrate(messages.length ? messages.join('\n') : fallback, messages.length > 0);
    },
    [celebrate, unit],
  );

  const saveWorkout = useCallback(
    (data: WorkoutInput, id?: string) => {
      const before = workoutsRef.current;
      if (id) {
        const after = persistWorkouts(before.map((w) => (w.id === id ? { ...w, ...data } : w)));
        announce(before, after, id, 'Workout updated.');
        return id;
      }
      const workout: Workout = { ...data, id: uid(), createdAt: new Date().toISOString(), source: 'repwise' };
      const after = persistWorkouts([workout, ...before]);
      announce(before, after, workout.id, 'Workout saved. Nice work.');
      return workout.id;
    },
    [announce, persistWorkouts],
  );

  const deleteWorkout = useCallback((id: string) => { persistWorkouts(workoutsRef.current.filter((w) => w.id !== id)); }, [persistWorkouts]);

  /** Adds Apple Health workouts that aren't already in RepWise. Returns how many were new. */
  const importWorkouts = useCallback(
    (incoming: Workout[]) => {
      const known = new Set(workoutsRef.current.map((w) => w.healthId).filter(Boolean));
      const fresh = incoming.filter((w) => w.healthId && !known.has(w.healthId) && (known.add(w.healthId), true));
      if (fresh.length) persistWorkouts([...workoutsRef.current, ...fresh]);
      updateSettings({ lastHealthImport: new Date().toISOString() });
      return fresh.length;
    },
    [persistWorkouts, updateSettings],
  );

  const removeHealthWorkouts = useCallback(() => { persistWorkouts(workoutsRef.current.filter((w) => w.source !== 'health')); }, [persistWorkouts]);

  const restoreBackup = useCallback(
    (data: { workouts?: unknown; settings?: unknown; profile?: unknown }) => {
      if (!Array.isArray(data.workouts)) throw new Error('That file is not a RepWise backup.');
      const valid = (data.workouts as Workout[]).filter((w) => w && typeof w.id === 'string' && typeof w.performedOn === 'string' && Array.isArray(w.sets));
      persistWorkouts(valid);
      if (data.settings && typeof data.settings === 'object') updateSettings(data.settings as Partial<Settings>);
      const restored = parseProfile(data.profile);
      if (restored) updateProfile(restored);
      return valid.length;
    },
    [persistWorkouts, updateProfile, updateSettings],
  );

  const snapshot = useMemo(() => progressSnapshot(workouts), [workouts]);

  return {
    loaded, workouts, settings, profile, updateProfile, live, celebration, snapshot, syncState, pendingCount, sync,
    saveWorkout, deleteWorkout, importWorkouts, removeHealthWorkouts, restoreBackup, updateSettings, setLive, celebrate,
  };
}

type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ userId, children }: { userId: string | null; children: ReactNode }) {
  const value = useStoreValue(userId);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** Sets for a live workout, pre-filled from the last time each exercise was done. */
export function startingSets(workouts: Workout[], exercises: string[], setsEach = 3): LiveSetDraft[] {
  return exercises.flatMap((exercise) => {
    const prev = exercise ? lastSetFor(workouts, exercise) : undefined;
    return Array.from({ length: setsEach }, () => ({ exercise, reps: prev ? String(prev.reps) : '', weight: prev?.weight ? String(prev.weight) : '' }));
  });
}

/** Starts a live workout (asking before replacing one in progress) and opens it. */
export function useStartWorkout() {
  const { live, setLive } = useStore();
  return useCallback(
    async (title: string, sets: LiveSetDraft[]) => {
      unlockAudio();
      if (live && !(await confirm('Workout in progress', 'Discard the current workout and start a new one?', 'Discard'))) return;
      setLive({ title, startedAt: Date.now(), restEndsAt: null, restTotal: 0, sets: sets.map((x) => ({ ...x, id: uid(), done: false })) });
      router.push('/live');
    },
    [live, setLive],
  );
}
