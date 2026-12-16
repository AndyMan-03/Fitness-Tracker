import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { confirm, unlockAudio } from './platform';
import { ACHIEVEMENTS, fmt, lastSetFor, newestFirst, progressSnapshot, type Workout } from './stats';

const KEYS = { workouts: 'repwise.workouts', settings: 'repwise.settings', live: 'repwise.live' };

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

function useStoreValue() {
  const [loaded, setLoaded] = useState(false);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [live, setLiveState] = useState<Live | null>(null);
  const [celebration, setCelebration] = useState<Celebration | null>(null);
  const workoutsRef = useRef(workouts);

  useEffect(() => {
    (async () => {
      const [[, w], [, s], [, l]] = await AsyncStorage.multiGet([KEYS.workouts, KEYS.settings, KEYS.live]);
      if (w) { workoutsRef.current = JSON.parse(w); setWorkouts(workoutsRef.current); }
      if (s) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(s) });
      if (l) setLiveState(JSON.parse(l));
      setLoaded(true);
    })();
  }, []);

  const persistWorkouts = useCallback((next: Workout[]) => {
    const sorted = newestFirst(next);
    workoutsRef.current = sorted;
    setWorkouts(sorted);
    AsyncStorage.setItem(KEYS.workouts, JSON.stringify(sorted));
    return sorted;
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(KEYS.settings, JSON.stringify(next));
      return next;
    });
  }, []);

  const setLive = useCallback((next: Live | null | ((prev: Live | null) => Live | null)) => {
    setLiveState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next;
      if (value) AsyncStorage.setItem(KEYS.live, JSON.stringify(value));
      else AsyncStorage.removeItem(KEYS.live);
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
    (data: { workouts?: unknown; settings?: unknown }) => {
      if (!Array.isArray(data.workouts)) throw new Error('That file is not a RepWise backup.');
      const valid = (data.workouts as Workout[]).filter((w) => w && typeof w.id === 'string' && typeof w.performedOn === 'string' && Array.isArray(w.sets));
      persistWorkouts(valid);
      if (data.settings && typeof data.settings === 'object') updateSettings(data.settings as Partial<Settings>);
      return valid.length;
    },
    [persistWorkouts, updateSettings],
  );

  const snapshot = useMemo(() => progressSnapshot(workouts), [workouts]);

  return {
    loaded, workouts, settings, live, celebration, snapshot,
    saveWorkout, deleteWorkout, importWorkouts, removeHealthWorkouts, restoreBackup, updateSettings, setLive, celebrate,
  };
}

type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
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
