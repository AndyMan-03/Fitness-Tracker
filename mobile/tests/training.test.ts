import { test } from 'node:test';
import assert from 'node:assert/strict';
import { platesFor, progressionTip, topReps } from '../src/lib/training.ts';
import type { Workout } from '../src/lib/stats.ts';

test('plates per side', () => {
  assert.deepEqual(platesFor(225, 45, 'lb'), { perSide: [45, 45], leftover: 0 });
  assert.deepEqual(platesFor(185, 45, 'lb'), { perSide: [45, 25], leftover: 0 });
  assert.deepEqual(platesFor(100, 20, 'kg'), { perSide: [25, 15], leftover: 0 });
  assert.deepEqual(platesFor(47, 45, 'lb'), { perSide: [], leftover: 1 });
  assert.deepEqual(platesFor(30, 45, 'lb'), { perSide: [], leftover: 0 });
});

test('rep goal tops', () => {
  assert.equal(topReps('8–12'), 12);
  assert.equal(topReps('5'), 5);
  assert.equal(topReps('30 sec'), null);
  assert.equal(topReps(undefined), null);
});

const w = (reps: number[], weight: number, name = 'Bench Press'): Workout => ({
  id: String(Math.random()), title: 'x', performedOn: '2026-12-10', duration: 30, notes: '', createdAt: '',
  sets: reps.map((r) => ({ exercise: name, reps: r, weight })),
});

test('suggests more weight only after hitting the top of the range on every set', () => {
  assert.deepEqual(progressionTip([w([12, 12, 12], 135)], 'bench press', '8–12', 'lb'), { from: 135, to: 140 });
  assert.equal(progressionTip([w([12, 11, 12], 135)], 'Bench Press', '8–12', 'lb'), null);
  assert.equal(progressionTip([w([12, 12], 0)], 'Bench Press', '8–12', 'lb'), null);
  assert.deepEqual(progressionTip([w([5, 5, 5, 5, 5], 60), w([3], 50)], 'Bench Press', '5', 'kg'), { from: 60, to: 62.5 });
  assert.equal(progressionTip([w([12], 135, 'Squat')], 'Bench Press', '8–12', 'lb'), null);
});
