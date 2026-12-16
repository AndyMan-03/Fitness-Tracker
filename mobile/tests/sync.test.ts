import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changedIds, chunks, mergeRemote, rowsFor } from '../src/lib/sync.ts';
import type { Workout } from '../src/lib/stats.ts';

const w = (id: string, title = id): Workout => ({ id, title, performedOn: '2026-12-10', duration: 30, notes: '', sets: [], createdAt: '2026-12-10T00:00:00Z' });

test('changedIds finds added, edited and removed workouts', () => {
  const a = w('a'), b = w('b'), c = w('c');
  assert.deepEqual(changedIds([a, b, c], [a, { ...b, title: 'B2' }, w('d')]).sort(), ['b', 'c', 'd']);
  assert.deepEqual(changedIds([a], [a]), []);
});

test('mergeRemote applies server rows but keeps unsent local edits', () => {
  const local = [w('a', 'local A'), w('b', 'local B'), w('c')];
  const merged = mergeRemote(local, [
    { id: 'a', data: w('a', 'server A'), deleted: false },
    { id: 'b', data: w('b', 'server B'), deleted: false },
    { id: 'c', data: null, deleted: true },
    { id: 'd', data: w('d', 'from phone'), deleted: false },
  ], new Set(['b']));
  assert.deepEqual(merged.map((x) => `${x.id}:${x.title}`).sort(), ['a:server A', 'b:local B', 'd:from phone']);
});

test('rowsFor sends tombstones for deleted workouts', () => {
  const rows = rowsFor([w('a')], ['a', 'gone'], 'user-1', 'now');
  assert.deepEqual(rows[0], { user_id: 'user-1', id: 'a', data: w('a'), deleted: false, updated_at: 'now' });
  assert.deepEqual(rows[1], { user_id: 'user-1', id: 'gone', data: null, deleted: true, updated_at: 'now' });
});

test('chunks splits large uploads', () => {
  assert.deepEqual(chunks([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
});
