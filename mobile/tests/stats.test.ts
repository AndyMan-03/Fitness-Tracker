import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExerciseStats, levelFor, progressSnapshot, validateWorkout, weekStreak, dayStreak, weekDays, monthGrid, activityName, type Workout } from '../src/lib/stats.ts';

let n = 0;
const w = (performedOn: string, sets: [string, number, number][], extra: Partial<Workout> = {}): Workout => ({
  id: String(++n), title: 'T', performedOn, duration: 45, notes: '', createdAt: `2026-01-01T00:00:${String(n).padStart(2, '0')}Z`,
  sets: sets.map(([exercise, reps, weight]) => ({ exercise, reps, weight })), ...extra,
});

test('detects PRs only after the first session', () => {
  const a = w('2026-12-01', [['Bench', 5, 100]]);
  const b = w('2026-12-03', [['bench ', 5, 110]]);
  const c = w('2026-12-05', [['Bench', 8, 105]]);
  const { stats, prs } = buildExerciseStats([c, a, b]);
  assert.equal(stats.length, 1);
  assert.equal(stats[0].best.weight, 110);
  assert.deepEqual([...prs.keys()], [b.id]);
});

test('bodyweight PRs use reps', () => {
  const a = w('2026-12-01', [['Pull-ups', 8, 0]]);
  const b = w('2026-12-02', [['Pull-ups', 10, 0]]);
  const { prs } = buildExerciseStats([a, b]);
  assert.equal(prs.get(b.id)?.[0].reps, 10);
});

test('week streak counts back from this or last week', () => {
  const now = new Date(2026, 11, 16, 12);
  const list = [w('2026-12-08', []), w('2026-12-01', []), w('2026-11-24', []), w('2026-11-10', [])];
  assert.equal(weekStreak(list, now), 3);
  assert.equal(weekStreak([w('2026-12-15', []), ...list], now), 4);
});

test('day streak counts back from today or yesterday', () => {
  const now = new Date(2026, 11, 16, 12);
  const list = [w('2026-12-15', []), w('2026-12-14', []), w('2026-12-14', []), w('2026-12-13', []), w('2026-12-11', [])];
  assert.equal(dayStreak(list, now), 3);
  assert.equal(dayStreak([w('2026-12-16', []), ...list], now), 4);
  assert.equal(dayStreak([w('2026-12-14', [])], now), 0);
});

test('weekDays returns Mon-Sun minutes', () => {
  const days = weekDays([w('2026-12-15', [], { duration: 30 }), w('2026-12-15', [], { duration: 20 })], new Date(2026, 11, 16, 12));
  assert.equal(days.length, 7);
  assert.equal(days[0].iso, '2026-12-14');
  assert.equal(days[1].minutes, 50);
});

test('levels grow by 50 XP each', () => {
  assert.equal(levelFor(0).level, 1);
  assert.equal(levelFor(100).level, 2);
  assert.equal(levelFor(249).level, 2);
  assert.equal(levelFor(250).level, 3);
});

test('achievements unlock from totals', () => {
  const snap = progressSnapshot([w('2026-12-01', [['Squat', 5, 200]], { duration: 61 })]);
  assert.ok(snap.unlocked.has('first'));
  assert.ok(snap.unlocked.has('hour'));
  assert.ok(!snap.unlocked.has('ten'));
  assert.equal(snap.totals.xp, 50 + 61 + 5);
});

test('validation', () => {
  assert.deepEqual(validateWorkout({ title: ' ', performedOn: '2026-12-01', duration: '', sets: [] }), { error: 'Give this workout a name.' });
  assert.deepEqual(validateWorkout({ title: 'A', performedOn: '2026-12-01', duration: '', sets: [{ exercise: 'Row', reps: '', weight: '' }] }), { error: 'Set 1 needs an exercise and reps.' });
  const ok = validateWorkout({ title: ' Push ', performedOn: '2026-12-01', duration: '40', sets: [{ exercise: '', reps: '', weight: '' }, { exercise: 'Dips', reps: '10', weight: '' }] });
  assert.ok('value' in ok);
  if ('value' in ok) assert.deepEqual(ok.value, { title: 'Push', performedOn: '2026-12-01', duration: 40, sets: [{ exercise: 'Dips', reps: 10, weight: 0 }] });
});

test('activityName', () => {
  assert.equal(activityName('highIntensityIntervalTraining'), 'High intensity interval training');
});

test('monthGrid pads to whole Monday-first weeks', () => {
  const dec = monthGrid(2026, 11);
  assert.equal(dec.length % 7, 0);
  assert.deepEqual(dec.slice(0, 2), [null, '2026-12-01']);
  assert.equal(dec.filter(Boolean).length, 31);
  assert.equal(dec[dec.indexOf('2026-12-31') + 1], null);
});
