import { exerciseKey, type Workout } from './stats.ts';

export type Unit = 'lb' | 'kg';
export const BARS: Record<Unit, number[]> = { lb: [45, 35, 15, 0], kg: [20, 15, 10, 0] };
export const PLATES: Record<Unit, number[]> = { lb: [45, 35, 25, 10, 5, 2.5], kg: [25, 20, 15, 10, 5, 2.5, 1.25] };

/** Plates to load on each side of the bar, heaviest first; `leftover` is the weight that can't be made per side. */
export function platesFor(total: number, bar: number, unit: Unit): { perSide: number[]; leftover: number } {
  let side = Math.max(0, (total - bar) / 2);
  const perSide: number[] = [];
  for (const p of PLATES[unit]) {
    while (side >= p - 1e-9) { perSide.push(p); side -= p; }
  }
  return { perSide, leftover: Math.round(side * 100) / 100 };
}

/** Top of a rep goal like "8–12" or "5"; null for timed goals. */
export function topReps(target: string | undefined): number | null {
  if (!target || /\b(sec|min)/i.test(target)) return null;
  const nums = target.match(/\d+/g)?.map(Number);
  return nums?.length ? Math.max(...nums) : null;
}

/**
 * Double progression: once every set last time hit the top of the rep goal at the same weight,
 * suggest the next weight up (5 lb / 2.5 kg).
 */
export function progressionTip(history: Workout[], exercise: string, target: string | undefined, unit: Unit): { from: number; to: number } | null {
  const top = topReps(target);
  if (!top || !exercise.trim()) return null;
  const key = exerciseKey(exercise);
  const last = history.find((w) => w.sets.some((s) => exerciseKey(s.exercise) === key));
  const sets = last?.sets.filter((s) => exerciseKey(s.exercise) === key) ?? [];
  const weight = sets[0]?.weight ?? 0;
  if (!weight || sets.some((s) => s.weight !== weight || s.reps < top)) return null;
  return { from: weight, to: weight + (unit === 'kg' ? 2.5 : 5) };
}
