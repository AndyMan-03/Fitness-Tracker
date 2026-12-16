import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leaderboard, type FriendStats } from '../src/lib/leaderboard.ts';
import { parseTime } from '../src/lib/time.ts';

const row = (name: string, week_start: string, week_workouts: number, week_minutes: number): FriendStats =>
  ({ user_id: name, name, code: name, week_start, week_workouts, week_minutes, streak: 0, last_workout: null });

test('leaderboard ranks this week only', () => {
  const now = new Date(2026, 11, 16);
  const board = leaderboard([row('a', '2026-12-14', 2, 90), row('b', '2026-12-07', 9, 500), row('c', '2026-12-14', 2, 120)], now);
  assert.deepEqual(board.map((r) => [r.name, r.week_workouts]), [['c', 2], ['a', 2], ['b', 0]]);
});

test('reminder times', () => {
  assert.equal(parseTime('18:00'), '18:00');
  assert.equal(parseTime('6 pm'), '18:00');
  assert.equal(parseTime('12:30am'), '00:30');
  assert.equal(parseTime('7'), '07:00');
  assert.equal(parseTime('25:00'), null);
  assert.equal(parseTime('soon'), null);
});
