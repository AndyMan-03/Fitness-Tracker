import type { LibraryBlock, LibraryPlan } from './library-types.ts';
import { exerciseById } from './library.ts';

/** Workouts the user built themselves. Same shape as library plans so every plan screen works with them. */
export type CustomPlans = { items: LibraryPlan[]; updatedAt: string };
export const EMPTY_PLANS: CustomPlans = { items: [], updatedAt: '' };
export const CUSTOM_PROGRAM = 'My workout';

const validBlock = (b: unknown): b is LibraryBlock => {
  const x = b as LibraryBlock;
  return !!x && typeof x.exerciseId === 'string' && typeof x.sets === 'number' && typeof x.target === 'string' && typeof x.rest === 'number';
};

export function parsePlans(x: unknown): CustomPlans | null {
  if (!x || typeof x !== 'object') return null;
  const p = x as Partial<CustomPlans>;
  const items = Array.isArray(p.items)
    ? p.items.filter((i): i is LibraryPlan => !!i && typeof i.id === 'string' && typeof i.name === 'string' && Array.isArray(i.blocks) && i.blocks.every(validBlock))
    : [];
  return { items, updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : '' };
}

/** Builds a plan from blocks, estimating minutes at ~40s of work per set plus rest. */
export function customPlan(id: string, name: string, blocks: LibraryBlock[]): LibraryPlan {
  const seconds = blocks.reduce((n, b) => n + b.sets * (40 + b.rest), 0);
  const equipment = [...new Set(blocks.map((b) => exerciseById(b.exerciseId)?.equipment ?? 'bodyweight'))];
  return {
    id, name: name.trim(), program: CUSTOM_PROGRAM, focus: 'custom', level: 'custom',
    minutes: Math.max(5, Math.round(seconds / 300) * 5), equipment, notes: '', blocks,
  };
}
