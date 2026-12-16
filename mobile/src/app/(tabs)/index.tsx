import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { WeekChart } from '@/components/charts';
import { Button, Card, Empty, Screen, SectionTitle, Stat, WorkoutRow, s } from '@/components/ui';
import { InstallPrompt } from '@/components/InstallPrompt';
import { focusIcon } from '@/components/library';
import { useAuth } from '@/lib/auth';
import { planSets, suggestedPlans } from '@/lib/library';
import { confirm } from '@/lib/platform';
import { startingSets, useStartWorkout, useStore } from '@/lib/store';
import { DAY, fmt, localISODate, parseDate, weekDays, weekStart, dayStreak, type Workout } from '@/lib/stats';
import { colors, mono } from '@/lib/theme';

function greeting(workouts: Workout[], weekCount: number, name: string) {
  const hour = new Date().getHours();
  const part = `${hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}${name ? `, ${name}` : ''}`;
  if (!workouts.length) return `${part}. Your first session is the hardest — let's go.`;
  const daysSince = Math.round((parseDate(localISODate()).getTime() - parseDate(workouts[0].performedOn).getTime()) / DAY);
  if (daysSince === 0) return `${part}. You trained today — nice work.`;
  if (weekCount >= 3) return `${part}. ${weekCount} sessions this week. You're on fire.`;
  if (daysSince >= 4) return `${part}. It's been ${daysSince} days — time to get back under the bar.`;
  return `${part}. A little progress adds up. Keep showing up.`;
}

function elapsed(ms: number) {
  const t = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function Overview() {
  const { workouts, snapshot, live, deleteWorkout, settings } = useStore();
  const startWorkout = useStartWorkout();
  const { name } = useAuth();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [live]);

  const start = weekStart();
  const thisWeek = workouts.filter((w) => parseDate(w.performedOn) >= start);
  const streak = dayStreak(workouts);
  const weekMinutes = thisWeek.reduce((n, w) => n + (w.duration || 0), 0);
  const totalHours = workouts.reduce((n, w) => n + (w.duration || 0), 0) / 60;
  const recentPrs = workouts.filter((w) => snapshot.prs.has(w.id)).slice(0, 3).flatMap((w) => snapshot.prs.get(w.id)!).slice(0, 4);

  const lastLifting = workouts.find((w) => w.sets.length);
  const repeat = (w: Workout) => startWorkout(w.title, startingSets(workouts, [...new Set(w.sets.map((x) => x.exercise))]));
  const [today] = useState(() => Math.floor(parseDate(localISODate()).getTime() / DAY));
  const picks = suggestedPlans(workouts, today);

  return (
    <Screen
      title="RepWise"
      subtitle={greeting(workouts, thisWeek.length, name)}
      right={
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={() => router.push('/settings')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Settings"
          style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="settings-sharp" size={20} color={colors.muted} />
        </Pressable>
        <Pressable onPress={() => router.push('/awards')} style={{ alignItems: 'center', backgroundColor: colors.limeBg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 }}>
          <Text style={{ color: colors.lime, fontWeight: '800', fontSize: 16 }}>Lv {snapshot.level.level}</Text>
          <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>{snapshot.level.title.toUpperCase()}</Text>
        </Pressable>
        </View>
      }
    >
      <InstallPrompt dismissible />
      {live ? (
        <Pressable onPress={() => router.push('/live')} style={{ backgroundColor: colors.limeBg, borderColor: colors.lime, borderWidth: 1, borderRadius: 18, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Ionicons name="pulse" size={22} color={colors.lime} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{live.title || 'Workout'} in progress</Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>{live.sets.filter((x) => x.done).length}/{live.sets.length} sets done · tap to resume</Text>
          </View>
          <Text style={{ color: colors.lime, fontSize: 20, fontWeight: '800', ...mono }}>{elapsed(now - live.startedAt)}</Text>
        </Pressable>
      ) : (
        <View style={{ gap: 10 }}>
          <Button label="Start workout" icon="play" onPress={() => startWorkout('Workout', startingSets(workouts, [''], 1))} style={{ paddingVertical: 17 }} />
          <Button label="Log a past workout" icon="add" variant="ghost" onPress={() => router.push('/log')} />
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="This week" value={thisWeek.length} unit={thisWeek.length === 1 ? 'workout' : 'workouts'} foot={weekMinutes ? `${weekMinutes} min trained` : 'Keep building your rhythm'} />
        <Stat label="Streak" value={streak} unit={streak === 1 ? 'day' : 'days'} foot="Days in a row" />
        <Stat label="Trained" value={fmt(totalHours, 1)} unit="hrs" foot={`${workouts.length} workouts total`} />
      </View>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={s.section}>This week</Text>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{weekMinutes} min · {thisWeek.length} {thisWeek.length === 1 ? 'workout' : 'workouts'}</Text>
        </View>
        <WeekChart days={weekDays(workouts)} />
      </Card>

      <SectionTitle right={<Text onPress={() => router.push('/library')} style={{ color: colors.lime, fontWeight: '600' }}>Library</Text>}>Quick start</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {lastLifting ? (
          <Pressable onPress={() => repeat(lastLifting)} style={qs}>
            <Ionicons name="repeat" size={18} color={colors.lime} />
            <Text style={qsTitle}>Repeat last</Text>
            <Text style={qsSub} numberOfLines={1}>{lastLifting.title}</Text>
          </Pressable>
        ) : null}
        {picks.map((p) => (
          <Pressable key={p.id} onPress={() => startWorkout(p.name, planSets(p, workouts))} onLongPress={() => router.push(`/plan/${p.id}`)} style={qs}
            accessibilityRole="button" accessibilityLabel={`Start ${p.name}`}>
            <Ionicons name={focusIcon(p.focus)} size={18} color={colors.lime} />
            <Text style={qsTitle} numberOfLines={1}>{p.name}</Text>
            <Text style={qsSub} numberOfLines={1}>{p.minutes} min · {p.blocks.length} exercises</Text>
          </Pressable>
        ))}
        <Pressable onPress={() => router.push('/library')} style={[qs, { borderStyle: 'dashed' }]} accessibilityRole="button">
          <Ionicons name="library" size={18} color={colors.lime} />
          <Text style={qsTitle}>Browse library</Text>
          <Text style={qsSub} numberOfLines={1}>All workouts</Text>
        </Pressable>
      </ScrollView>

      {recentPrs.length ? (
        <>
          <SectionTitle>Recent records</SectionTitle>
          <Card style={{ gap: 10 }}>
            {recentPrs.map((p, i) => (
              <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Text style={s.pr}>PR</Text>
                <Text style={{ color: colors.text, flex: 1, fontWeight: '600' }}>{p.name}</Text>
                <Text style={{ color: colors.lime, fontWeight: '700', ...mono }}>{p.weighted ? `${fmt(p.weight, 2)} ${settings.unit}` : `${p.reps} reps`}</Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle right={workouts.length > 4 ? <Text onPress={() => router.push('/history')} style={{ color: colors.lime, fontWeight: '600' }}>See all</Text> : null}>Recent workouts</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {workouts.length ? workouts.slice(0, 4).map((w) => (
          <WorkoutRow key={w.id} workout={w} prs={snapshot.prs.get(w.id)}
            onRepeat={w.sets.length ? () => repeat(w) : undefined}
            onEdit={() => router.push({ pathname: '/log', params: { id: w.id } })}
            onDelete={async () => (await confirm('Delete workout?', `${w.title} will be removed.`, 'Delete')) && deleteWorkout(w.id)} />
        )) : <Empty icon="barbell" title="No workouts yet" text="Start a workout or import your Apple Health history from Settings." />}
      </Card>
    </Screen>
  );
}

const qs = { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 16, padding: 14, width: 140, gap: 4 } as const;
const qsTitle = { color: colors.text, fontWeight: '700', fontSize: 15, marginTop: 4 } as const;
const qsSub = { color: colors.muted, fontSize: 12 } as const;
