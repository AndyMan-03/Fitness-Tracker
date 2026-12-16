import { EMPTY_PLANS, parsePlans, type CustomPlans } from './custom.ts';
import { EMPTY_PROFILE, parseProfile, type Profile } from './profile.ts';
import { EMPTY_SCHEDULE, parseSchedule, type Schedule } from './schedule.ts';

/**
 * Small per-user documents (profile, custom workouts, weekly plan). Each syncs as one row in the
 * `workouts` table with id `doc:<name>`, newest `updatedAt` wins. The rows are written with
 * `deleted: true` so older app versions, which treat every row as a workout, simply ignore them.
 */
export type Docs = { profile: Profile; plans: CustomPlans; schedule: Schedule };
export type DocName = keyof Docs;
export const DOC_NAMES: DocName[] = ['profile', 'plans', 'schedule'];
export const DOC_PREFIX = 'doc:';
export const EMPTY_DOCS: Docs = { profile: EMPTY_PROFILE, plans: EMPTY_PLANS, schedule: EMPTY_SCHEDULE };

const PARSERS: { [K in DocName]: (x: unknown) => Docs[K] | null } = { profile: parseProfile, plans: parsePlans, schedule: parseSchedule };

export function parseDoc<K extends DocName>(name: K, x: unknown): Docs[K] | null {
  return PARSERS[name](x) as Docs[K] | null;
}

/** The more recently edited copy; `a` wins ties. */
export const newerDoc = <T extends { updatedAt: string }>(a: T, b: T): T => (b.updatedAt > a.updatedAt ? b : a);

export const docRow = (name: DocName, value: unknown, userId: string, now = new Date().toISOString()) =>
  ({ user_id: userId, id: `${DOC_PREFIX}${name}`, data: value, deleted: true, updated_at: now });
