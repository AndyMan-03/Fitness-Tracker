import { test } from 'node:test';
import assert from 'node:assert/strict';
import { customPlan, parsePlans } from '../src/lib/custom.ts';
import { docRow, EMPTY_DOCS, newerDoc, parseDoc } from '../src/lib/docs.ts';
import { parseSchedule } from '../src/lib/schedule.ts';
import { mergeRemote } from '../src/lib/sync.ts';

test('doc rows are tombstones to older clients', () => {
  const row = docRow('plans', { items: [], updatedAt: 'x' }, 'u1', 'now');
  assert.equal(row.id, 'doc:plans');
  assert.equal(row.deleted, true);
  assert.deepEqual(mergeRemote([], [row as never], new Set()), []);
});

test('newest doc wins', () => {
  const a = { ...EMPTY_DOCS.schedule, updatedAt: '2026-12-01' }, b = { ...EMPTY_DOCS.schedule, updatedAt: '2026-12-02' };
  assert.equal(newerDoc(a, b), b);
  assert.equal(newerDoc(b, a), b);
});

test('custom plans and schedules are validated', () => {
  const plan = customPlan('c1', ' Arms ', [{ exerciseId: 'push_up', sets: 3, target: '10', rest: 60 }]);
  assert.equal(plan.name, 'Arms');
  assert.equal(plan.minutes, 5);
  assert.deepEqual(parsePlans({ items: [plan, { id: 1 }], updatedAt: 't' }), { items: [plan], updatedAt: 't' });
  assert.deepEqual(parseSchedule({ days: ['rest', 3, 'workout_001'] })?.days, ['rest', null, 'workout_001', null, null, null, null]);
  assert.equal(parseDoc('profile', null), null);
});
