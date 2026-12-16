import { supabase } from './supabase';
import type { FriendStats } from './leaderboard';
import { dayStreak, localISODate, parseDate, weekStart, type Workout } from './stats';

export { leaderboard, type FriendStats } from './leaderboard';

export type Cheer = { id: number; from_user: string; to_user: string; created_at: string };

/** Shares this week's totals and the day streak with friends. */
export async function publishStats(userId: string, name: string, workouts: Workout[]) {
  const start = weekStart();
  const week = workouts.filter((w) => parseDate(w.performedOn) >= start);
  const last = workouts.reduce<string | null>((m, w) => (!m || w.performedOn > m ? w.performedOn : m), null);
  await supabase.from('friend_stats').upsert({
    user_id: userId, name: name.slice(0, 40), week_start: localISODate(start),
    week_workouts: week.length, week_minutes: week.reduce((n, w) => n + (w.duration || 0), 0),
    streak: dayStreak(workouts), last_workout: last, updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
}

/** You and your friends (row-level security returns only those). */
export async function loadFriends(): Promise<FriendStats[]> {
  const { data, error } = await supabase.from('friend_stats').select('user_id, name, code, week_start, week_workouts, week_minutes, streak, last_workout');
  if (error) throw error;
  return data as FriendStats[];
}

export async function loadCheers(userId: string): Promise<Cheer[]> {
  const { data } = await supabase.from('cheers').select('id, from_user, to_user, created_at').eq('to_user', userId).order('created_at', { ascending: false }).limit(10);
  return (data ?? []) as Cheer[];
}

export async function addFriend(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('add_friend', { friend_code: code });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function removeFriend(id: string) {
  const { error } = await supabase.rpc('remove_friend', { friend: id });
  if (error) throw new Error(error.message);
}

export async function cheer(from: string, to: string) {
  const { error } = await supabase.from('cheers').insert({ from_user: from, to_user: to });
  if (error) throw new Error(error.message);
}
