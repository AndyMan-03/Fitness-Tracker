/** Weekly plan, Monday first: a plan id, `'rest'`, or null for not planned. */
export type Schedule = { days: (string | null)[]; updatedAt: string };
export const REST = 'rest';
export const EMPTY_SCHEDULE: Schedule = { days: [null, null, null, null, null, null, null], updatedAt: '' };
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const dayIndex = (d: Date = new Date()) => (d.getDay() + 6) % 7;

export function parseSchedule(x: unknown): Schedule | null {
  if (!x || typeof x !== 'object') return null;
  const s = x as Partial<Schedule>;
  const days = Array.from({ length: 7 }, (_, i) => (Array.isArray(s.days) && typeof s.days[i] === 'string' ? (s.days[i] as string) : null));
  return { days, updatedAt: typeof s.updatedAt === 'string' ? s.updatedAt : '' };
}
