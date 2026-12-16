import type { Workout } from './stats.ts';

/** A row in the `workouts` table. Deleted workouts stay as tombstones so other devices drop them too. */
export type RemoteRow = { id: string; data: Workout | null; deleted: boolean; updated_at?: string };

/** Ids whose workout was added, changed or removed between two lists (by reference). */
export function changedIds(before: Workout[], after: Workout[]): string[] {
  const prev = new Map(before.map((w) => [w.id, w]));
  const ids = new Set<string>();
  for (const w of after) if (prev.get(w.id) !== w) ids.add(w.id);
  const next = new Set(after.map((w) => w.id));
  for (const id of prev.keys()) if (!next.has(id)) ids.add(id);
  return [...ids];
}

/** Applies server rows to the local list. Workouts with unsent local edits keep the local version. */
export function mergeRemote(local: Workout[], remote: RemoteRow[], pending: Set<string>): Workout[] {
  const byId = new Map(local.map((w) => [w.id, w]));
  for (const row of remote) {
    if (pending.has(row.id)) continue;
    if (row.deleted || !row.data) byId.delete(row.id);
    else byId.set(row.id, { ...row.data, id: row.id });
  }
  return [...byId.values()];
}

/** Rows to upsert for the given ids: the current workout, or a tombstone if it was deleted. */
export function rowsFor(workouts: Workout[], ids: string[], userId: string, now = new Date().toISOString()) {
  const byId = new Map(workouts.map((w) => [w.id, w]));
  return ids.map((id) => {
    const w = byId.get(id);
    return { user_id: userId, id, data: w ?? null, deleted: !w, updated_at: now };
  });
}

export function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
