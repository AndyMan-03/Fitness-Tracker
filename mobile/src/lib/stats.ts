export type WorkoutSet = { exercise: string; reps: number; weight: number };

export type Workout = {
  id: string;
  title: string;
  performedOn: string; // YYYY-MM-DD, local date
  duration: number | null; // minutes
  notes: string;
  sets: WorkoutSet[];
  createdAt: string;
  source?: 'repwise' | 'health';
  healthId?: string;
  activity?: string;
  calories?: number;
  distanceKm?: number;
};

export type Session = {
  date: string;
  workoutId: string;
  topWeight: number;
  maxReps: number;
  e1rm: number;
  volume: number;
  sets: number;
};

export type ExerciseStats = {
  key: string;
  name: string;
  sessions: Session[];
  best: { weight: number; reps: number; e1rm: number; volume: number };
  bestDates: Partial<Record<'weight' | 'reps' | 'e1rm' | 'volume', string>>;
};

export type PR = { name: string; weight: number; reps: number; weighted: boolean };

export const DAY = 86400000;

export function localISODate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function parseDate(iso: string): Date {
  return new Date(`${iso}T12:00:00`);
}
/** Day cells for a month view, Monday first; `null` pads the first and last weeks. `month` is 0-based. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const cells: (string | null)[] = Array.from({ length: (first.getDay() + 6) % 7 }, () => null);
  for (let d = 1; d <= days; d++) cells.push(localISODate(new Date(year, month, d)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function weekStart(d: Date = new Date()): Date {
  const s = new Date(d);
  s.setHours(0, 0, 0, 0);
  s.setDate(s.getDate() - ((s.getDay() + 6) % 7));
  return s;
}
export function exerciseKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}
export function e1rm(weight: number, reps: number): number {
  if (!(weight > 0 && reps > 0)) return 0;
  return reps === 1 ? weight : weight * (1 + reps / 30);
}
export function volumeOf(w: Workout): number {
  return w.sets.reduce((n, s) => n + s.reps * s.weight, 0);
}
export function fmt(n: number, digits = 0): string {
  return Number(n).toLocaleString(undefined, { maximumFractionDigits: digits });
}
export function compact(n: number): string {
  return n >= 10000 ? `${fmt(n / 1000, 1)}k` : fmt(n);
}
export function newestFirst(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => b.performedOn.localeCompare(a.performedOn) || b.createdAt.localeCompare(a.createdAt));
}
function chronological(workouts: Workout[]): Workout[] {
  return [...workouts].sort((a, b) => a.performedOn.localeCompare(b.performedOn) || a.createdAt.localeCompare(b.createdAt));
}

export function buildExerciseStats(workouts: Workout[]): { stats: ExerciseStats[]; prs: Map<string, PR[]> } {
  const byKey = new Map<string, ExerciseStats>();
  const prs = new Map<string, PR[]>();
  for (const w of chronological(workouts)) {
    const perExercise = new Map<string, { name: string; sets: WorkoutSet[] }>();
    for (const s of w.sets) {
      const key = exerciseKey(s.exercise);
      if (!key) continue;
      if (!perExercise.has(key)) perExercise.set(key, { name: s.exercise.trim(), sets: [] });
      perExercise.get(key)!.sets.push(s);
    }
    const found: PR[] = [];
    for (const [key, { name, sets }] of perExercise) {
      let ex = byKey.get(key);
      if (!ex) {
        ex = { key, name, sessions: [], best: { weight: 0, reps: 0, e1rm: 0, volume: 0 }, bestDates: {} };
        byKey.set(key, ex);
      }
      ex.name = name;
      const session: Session = {
        date: w.performedOn,
        workoutId: w.id,
        topWeight: Math.max(...sets.map((s) => s.weight)),
        maxReps: Math.max(...sets.map((s) => s.reps)),
        e1rm: Math.max(...sets.map((s) => e1rm(s.weight, s.reps))),
        volume: sets.reduce((n, s) => n + s.reps * s.weight, 0),
        sets: sets.length,
      };
      const weighted = session.topWeight > 0;
      if (ex.sessions.length && (weighted ? session.topWeight > ex.best.weight : session.maxReps > ex.best.reps)) {
        found.push({ name, weight: session.topWeight, reps: session.maxReps, weighted });
      }
      const fields: ['weight' | 'reps' | 'e1rm' | 'volume', number][] = [
        ['weight', session.topWeight], ['reps', session.maxReps], ['e1rm', session.e1rm], ['volume', session.volume],
      ];
      for (const [field, value] of fields) {
        if (value > ex.best[field]) { ex.best[field] = value; ex.bestDates[field] = w.performedOn; }
      }
      ex.sessions.push(session);
    }
    if (found.length) prs.set(w.id, found);
  }
  const stats = [...byKey.values()].sort(
    (a, b) => b.sessions[b.sessions.length - 1].date.localeCompare(a.sessions[a.sessions.length - 1].date) || b.sessions.length - a.sessions.length,
  );
  return { stats, prs };
}

export function dayStreak(workouts: Workout[], now: Date = new Date()): number {
  const days = new Set(workouts.map((w) => w.performedOn));
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (!days.has(localISODate(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(localISODate(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function weekStreak(workouts: Workout[], now: Date = new Date()): number {
  const weeks = new Set(workouts.map((w) => weekStart(parseDate(w.performedOn)).getTime()));
  let cursor = weekStart(now);
  if (!weeks.has(cursor.getTime())) cursor = weekStart(new Date(cursor.getTime() - 3 * DAY));
  let streak = 0;
  while (weeks.has(cursor.getTime())) {
    streak++;
    cursor = weekStart(new Date(cursor.getTime() - 3 * DAY));
  }
  return streak;
}

export function longestWeekStreak(workouts: Workout[]): number {
  const weeks = [...new Set(workouts.map((w) => weekStart(parseDate(w.performedOn)).getTime()))].sort((a, b) => a - b);
  let best = 0, run = 0, prev: number | null = null;
  for (const t of weeks) {
    run = prev !== null && Math.round((t - prev) / (7 * DAY)) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = t;
  }
  return best;
}

export type DayTotal = { date: Date; iso: string; count: number; minutes: number };

export function weekDays(workouts: Workout[], now: Date = new Date()): DayTotal[] {
  const start = weekStart(now);
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = localISODate(date);
    const list = workouts.filter((w) => w.performedOn === iso);
    return { date, iso, count: list.length, minutes: list.reduce((n, w) => n + (w.duration || 0), 0) };
  });
}

export type Totals = ReturnType<typeof trainingTotals>;

export function trainingTotals(workouts: Workout[], stats: ExerciseStats[], prs: Map<string, PR[]>) {
  const prCount = [...prs.values()].reduce((n, p) => n + p.length, 0);
  const minutes = workouts.reduce((n, w) => n + (w.duration || 0), 0);
  const volume = workouts.reduce((n, w) => n + volumeOf(w), 0);
  const sets = workouts.reduce((n, w) => n + w.sets.length, 0);
  return {
    workouts: workouts.length, prCount, minutes, volume, sets,
    exercises: stats.length,
  };
}

export function progressSnapshot(workouts: Workout[]) {
  const { stats, prs } = buildExerciseStats(workouts);
  const totals = trainingTotals(workouts, stats, prs);
  return { stats, prs, totals };
}

export function setSummary(w: Workout): string {
  if (!w.sets.length) {
    const bits = [w.activity, w.distanceKm ? `${fmt(w.distanceKm, 2)} km` : '', w.calories ? `${fmt(w.calories)} kcal` : ''].filter(Boolean);
    return bits.length ? bits.join(' · ') : 'No sets added';
  }
  const exercises = [...new Set(w.sets.map((s) => s.exercise))];
  const more = exercises.length > 2 ? ` + ${exercises.length - 2} more` : '';
  return `${w.sets.length} ${w.sets.length === 1 ? 'set' : 'sets'} · ${exercises.slice(0, 2).join(', ')}${more}`;
}

export function validateWorkout(input: { title: string; performedOn: string; duration: string | number | null; sets: { exercise: string; reps: string | number; weight: string | number }[] }): { error: string } | { value: Pick<Workout, 'title' | 'performedOn' | 'duration' | 'sets'> } {
  const title = input.title.trim();
  if (!title) return { error: 'Give this workout a name.' };
  if (title.length > 80) return { error: 'Workout name must be 80 characters or fewer.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.performedOn) || Number.isNaN(parseDate(input.performedOn).getTime())) return { error: 'Use a valid date (YYYY-MM-DD).' };
  let duration: number | null = null;
  if (input.duration !== null && String(input.duration).trim() !== '') {
    duration = Number(input.duration);
    if (!Number.isInteger(duration) || duration < 0 || duration > 1440) return { error: 'Duration must be 0–1440 minutes.' };
  }
  const sets: WorkoutSet[] = [];
  for (const [i, s] of input.sets.entries()) {
    const exercise = s.exercise.trim();
    const blank = !exercise && String(s.reps).trim() === '' && String(s.weight).trim() === '';
    if (blank) continue;
    const reps = Number(s.reps);
    const weight = String(s.weight).trim() === '' ? 0 : Number(s.weight);
    if (!exercise || !Number.isInteger(reps) || reps < 1 || reps > 1000) return { error: `Set ${i + 1} needs an exercise and reps.` };
    if (!Number.isFinite(weight) || weight < 0 || weight > 10000) return { error: `Set ${i + 1} has an invalid weight.` };
    sets.push({ exercise, reps, weight });
  }
  return { value: { title, performedOn: input.performedOn, duration, sets } };
}

export function activityName(key: string): string {
  const words = key.replace(/([A-Z])/g, ' $1').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The most recent logged set of an exercise (workouts are newest first). */
export function lastSetFor(workouts: Workout[], name: string): WorkoutSet | undefined {
  const key = exerciseKey(name);
  for (const w of workouts) {
    const found = [...w.sets].reverse().find((s) => exerciseKey(s.exercise) === key);
    if (found) return found;
  }
  return undefined;
}
