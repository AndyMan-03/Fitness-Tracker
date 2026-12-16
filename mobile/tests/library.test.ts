import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, PLANS, equipmentSummary, exerciseById, exerciseByName, isTimed, planSets, searchExercises, searchPlans, suggestedPlans, targetNumber } from '../src/lib/library.ts';
import type { Workout } from '../src/lib/stats.ts';

const workout = (title: string, sets: Workout['sets']): Workout => ({
  id: title, title, performedOn: '2026-12-10', duration: 40, notes: '', sets, createdAt: '2026-12-10T00:00:00Z',
});

test('every plan block points at a library exercise with an image', () => {
  assert.equal(PLANS.length, 26);
  assert.equal(EXERCISES.length, 50);
  for (const plan of PLANS) for (const b of plan.blocks) assert.ok(exerciseById(b.exerciseId)?.image.startsWith('library/images/'));
});

test('targets parse to a starting rep count', () => {
  assert.equal(targetNumber('8–12'), 8);
  assert.equal(targetNumber('8–12 / side'), 8);
  assert.equal(targetNumber('20–40 sec'), 20);
  assert.ok(isTimed('30 sec'));
  assert.ok(!isTimed('8–12'));
});

test('plan sets use your last logged set, else the plan target', () => {
  const plan = PLANS.find((p) => p.name === 'Full Body Strength A')!;
  const history = [workout('A', [{ exercise: 'goblet squat', reps: 10, weight: 35 }])];
  const sets = planSets(plan, history);
  assert.equal(sets.length, plan.blocks.reduce((n, b) => n + b.sets, 0));
  const squat = sets.find((s) => s.exercise === 'Goblet Squat')!;
  assert.deepEqual([squat.reps, squat.weight, squat.rest], ['10', '35', plan.blocks[0].rest]);
  const plank = sets.find((s) => s.exercise === 'Forearm Plank')!;
  assert.equal(plank.reps, String(targetNumber(plank.target)));
  assert.equal(plank.weight, '');
});

test('search, lookup and suggestions', () => {
  assert.ok(searchPlans('goblet', null).length > 0);
  assert.ok(searchPlans('', 'core').every((p) => p.focus === 'core'));
  assert.ok(searchExercises('triceps', null).some((e) => e.name === 'Push-Up'));
  assert.equal(exerciseByName('  push-up ')?.id, 'push_up');
  assert.equal(equipmentSummary(['bodyweight', 'dumbbells', 'resistance_band']), 'Dumbbells + Band');
  assert.equal(equipmentSummary(['bodyweight']), 'No equipment');
  const core = PLANS.find((p) => p.focus === 'core')!;
  const picks = suggestedPlans([workout(core.name, [])], 3);
  assert.equal(picks.length, 3);
  assert.ok(picks.every((p) => p.focus !== 'core'));
});
