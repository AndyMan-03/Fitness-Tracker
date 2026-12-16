import { LIBRARY } from '../data/library.ts';
import { PROGRAMS } from '../data/programs.ts';
import type { LibraryExercise, LibraryPlan } from './library-types.ts';
import { exerciseKey, lastSetFor, type Workout } from './stats.ts';

export type { LibraryBlock, LibraryExercise, LibraryPlan } from './library-types.ts';

export const EXERCISES = [...LIBRARY.exercises, ...PROGRAMS.exercises];
export const PLANS = [...LIBRARY.plans, ...PROGRAMS.plans];

const byId = new Map(EXERCISES.map((e) => [e.id, e]));
const byName = new Map(EXERCISES.map((e) => [exerciseKey(e.name), e]));

export const exerciseById = (id: string): LibraryExercise | undefined => byId.get(id);
export const exerciseByName = (name: string): LibraryExercise | undefined => byName.get(exerciseKey(name));
export const planById = (id: string): LibraryPlan | undefined => PLANS.find((p) => p.id === id);
export const plansUsing = (exerciseId: string) => PLANS.filter((p) => p.blocks.some((b) => b.exerciseId === exerciseId));

/** "upper_body" → "Upper body" */
export const pretty = (value: string) => value.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export const PLAN_FOCUSES = [...new Set(PLANS.map((p) => p.focus))];
export const EXERCISE_CATEGORIES = [...new Set(EXERCISES.map((e) => e.category))];

export function equipmentSummary(items: string[]): string {
  const needs = [
    items.some((x) => x.includes('barbell')) && 'Barbell',
    items.some((x) => x.includes('dumbbell')) && 'Dumbbells',
    items.some((x) => /machine|cable|gym/.test(x)) && 'Gym machines',
    items.some((x) => x.includes('band')) && 'Band',
  ].filter(Boolean);
  return needs.length ? needs.join(' + ') : 'No equipment';
}

/** First number in a target like "8–12", "8–12 / side" or "20–40 sec". */
export function targetNumber(target: string): number | null {
  const m = target.match(/\d+/);
  return m ? Number(m[0]) : null;
}

export const isTimed = (target: string) => /\b(sec|min)/i.test(target);

export type PlannedSet = { exercise: string; reps: string; weight: string; target: string; rest: number };

/** Live-workout sets for a plan, pre-filled from your last time doing each exercise, else the plan's target.
 * A block with 0 rest is supersetted with the next block, so their sets alternate. */
export function planSets(plan: LibraryPlan, history: Workout[]): PlannedSet[] {
  const setsFor = (block: LibraryPlan['blocks'][number]): PlannedSet[] => {
    const exercise = exerciseById(block.exerciseId)?.name ?? block.exerciseId;
    const prev = lastSetFor(history, exercise);
    const reps = prev ? String(prev.reps) : String(targetNumber(block.target) ?? '');
    const weight = prev?.weight ? String(prev.weight) : '';
    return Array.from({ length: block.sets }, () => ({ exercise, reps, weight, target: block.target, rest: block.rest }));
  };
  const out: PlannedSet[] = [];
  for (let i = 0; i < plan.blocks.length; i++) {
    const block = plan.blocks[i];
    const partner = block.rest === 0 ? plan.blocks[i + 1] : undefined;
    if (!partner) { out.push(...setsFor(block)); continue; }
    const a = setsFor(block), b = setsFor(partner);
    for (let n = 0; n < Math.max(a.length, b.length); n++) out.push(...(a[n] ? [a[n]] : []), ...(b[n] ? [b[n]] : []));
    i++;
  }
  return out;
}

const matches = (query: string, ...fields: string[]) => {
  const q = query.trim().toLowerCase();
  return !q || fields.some((f) => f.toLowerCase().replace(/_/g, ' ').includes(q));
};

export function searchPlans(query: string, focus: string | null): LibraryPlan[] {
  return PLANS.filter((p) => (!focus || p.focus === focus) && matches(query, p.name, p.focus, p.level, p.program ?? '',
    ...p.blocks.map((b) => exerciseById(b.exerciseId)?.name ?? '')));
}

export function searchExercises(query: string, category: string | null): LibraryExercise[] {
  return EXERCISES.filter((e) => (!category || e.category === category) && matches(query, e.name, e.category, e.equipment, ...e.muscles));
}

/** A few plans to suggest today: rotates daily, skipping the focus you trained most recently. */
export function suggestedPlans(history: Workout[], day: number, count = 3): LibraryPlan[] {
  const lastFocus = history.length ? PLANS.find((p) => p.name === history[0].title)?.focus : undefined;
  const pool = PLANS.filter((p) => p.focus !== lastFocus);
  return Array.from({ length: Math.min(count, pool.length) }, (_, i) => pool[(day + i * 7) % pool.length])
    .filter((p, i, all) => all.indexOf(p) === i);
}
