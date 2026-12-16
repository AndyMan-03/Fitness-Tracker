import { localISODate, weekStart } from './stats.ts';

/** A row of `friend_stats`: what friends see about each other. */
export type FriendStats = {
  user_id: string; name: string; code: string; week_start: string | null;
  week_workouts: number; week_minutes: number; streak: number; last_workout: string | null;
};
/** This week's challenge: most workouts, then most minutes. Stale weeks count as zero. */
export function leaderboard(rows: FriendStats[], now = new Date()) {
  const thisWeek = localISODate(weekStart(now));
  return rows
    .map((r) => (r.week_start === thisWeek ? r : { ...r, week_workouts: 0, week_minutes: 0 }))
    .sort((a, b) => b.week_workouts - a.week_workouts || b.week_minutes - a.week_minutes || a.name.localeCompare(b.name));
}
