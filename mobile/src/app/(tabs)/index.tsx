import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ActivityRings, WeekChart } from '@/components/charts';
import { Button, Card, CardHeader, Empty, Screen, SectionTitle, WorkoutRow, s } from '@/components/ui';
import { InstallPrompt } from '@/components/InstallPrompt';
import { focusIcon, photoUri } from '@/components/library';
import { useAuth } from '@/lib/auth';
import { exerciseById, planSets, suggestedPlans } from '@/lib/library';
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

/** Weekly ring goals: 150 minutes is the common health guideline; a full streak ring is a week of daily training. */
const GOALS = { minutes: 150, workouts: 4, streak: 7 };

function RingLabel({ label, value, goal, unit, color }: { label: string; value: number; goal: number; unit: string; color: string }) {
  return (
    <View>
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color, fontSize: 22, fontWeight: '700', ...mono }}>
        {value}/{goal}<Text style={{ fontSize: 14, fontWeight: '700' }}> {unit}</Text>
      </Text>
    </View>
  );
}

function BigNumber({ title, value, unit, foot, color }: { title: string; value: string; unit?: string; foot: string; color: string }) {
  return (
    <Card style={{ flex: 1, padding: 0 }}>
      <CardHeader title={title} />
      <View style={{ padding: 16, paddingTop: 10, gap: 2 }}>
        <Text style={{ color: colors.muted, fontSize: 13 }}>{foot}</Text>
        <Text style={{ color, fontSize: 30, fontWeight: '700', ...mono }} numberOfLines={1} adjustsFontSizeToFit>
          {value}{unit ? <Text style={{ fontSize: 16 }}> {unit}</Text> : null}
        </Text>
      </View>
    </Card>
  );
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
      eyebrow={new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }).toUpperCase()}
      title="Summary"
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

      <Card style={{ padding: 0 }}>
        <CardHeader title="Activity Rings" />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, padding: 16 }}>
          <ActivityRings size={150} rings={[
            { pct: weekMinutes / GOALS.minutes, color: colors.move },
            { pct: thisWeek.length / GOALS.workouts, color: colors.lime },
            { pct: streak / GOALS.streak, color: colors.stand },
          ]} />
          <View style={{ flex: 1, gap: 8 }}>
            <RingLabel label="Minutes" value={weekMinutes} goal={GOALS.minutes} unit="MIN" color={colors.move} />
            <RingLabel label="Workouts" value={thisWeek.length} goal={GOALS.workouts} unit="WEEK" color={colors.lime} />
            <RingLabel label="Streak" value={streak} goal={GOALS.streak} unit="DAYS" color={colors.stand} />
          </View>
        </View>
      </Card>

      <Card style={{ padding: 0 }}>
        <CardHeader title="This Week" onPress={() => router.push('/history')} />
        <View style={{ padding: 16, paddingTop: 10, gap: 12 }}>
          <View>
            <Text style={{ color: colors.muted, fontSize: 13 }}>Time trained</Text>
            <Text style={{ color: colors.move, fontSize: 30, fontWeight: '700', ...mono }}>{weekMinutes}<Text style={{ fontSize: 16 }}> MIN</Text></Text>
          </View>
          <WeekChart days={weekDays(workouts)} color={colors.move} />
        </View>
      </Card>

      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BigNumber title="Trained" foot="All time" value={fmt(totalHours, 1)} unit="HRS" color={colors.purple} />
        <BigNumber title="Workouts" foot="All time" value={String(workouts.length)} color={colors.blue} />
      </View>

      <SectionTitle right={<Text onPress={() => router.push('/library')} style={{ color: colors.lime, fontWeight: '600' }}>Library</Text>}>Quick start</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {lastLifting ? (
          <Pressable onPress={() => repeat(lastLifting)} style={qs}>
            <Ionicons name="repeat" size={18} color={colors.lime} />
            <Text style={qsTitle}>Repeat last</Text>
            <Text style={qsSub} numberOfLines={1}>{lastLifting.title}</Text>
          </Pressable>
        ) : null}
        {picks.map((p) => {
          const first = exerciseById(p.blocks[0]?.exerciseId ?? '');
          return (
            <Pressable key={p.id} onPress={() => startWorkout(p.name, planSets(p, workouts))} onLongPress={() => router.push(`/plan/${p.id}`)}
              style={photoCard} accessibilityRole="button" accessibilityLabel={`Start ${p.name}`}>
              {first ? <Image source={{ uri: photoUri(first.id) }} resizeMode="cover" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} /> : null}
              <Svg style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} width="100%" height="100%">
                <Defs>
                  <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0.25" stopColor="#000" stopOpacity={0} />
                    <Stop offset="1" stopColor="#000" stopOpacity={0.92} />
                  </LinearGradient>
                </Defs>
                <Rect x="0" y="0" width="100%" height="100%" fill="url(#fade)" />
              </Svg>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name={focusIcon(p.focus)} size={12} color={colors.lime} />
                <Text style={{ color: colors.lime, fontSize: 11, fontWeight: '800', letterSpacing: 0.6 }} numberOfLines={1}>{(p.program ?? 'Quick start').toUpperCase()}</Text>
              </View>
              <Text style={{ color: colors.text, fontSize: 19, fontWeight: '700' }} numberOfLines={1}>{p.name}</Text>
              <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>{p.minutes} min · {p.blocks.length} exercises</Text>
            </Pressable>
          );
        })}
        <Pressable onPress={() => router.push('/library')} style={[qs, { borderStyle: 'dashed', borderColor: colors.line }]} accessibilityRole="button">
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

const qs = { backgroundColor: colors.panel, borderColor: colors.panel, borderWidth: 1, borderRadius: 20, padding: 14, width: 140, height: 180, gap: 4, justifyContent: 'flex-end' } as const;
const photoCard = { width: 270, height: 180, borderRadius: 20, overflow: 'hidden', backgroundColor: colors.panel, padding: 14, gap: 2, justifyContent: 'flex-end' } as const;
const qsTitle = { color: colors.text, fontWeight: '700', fontSize: 15, marginTop: 4 } as const;
const qsSub = { color: colors.muted, fontSize: 12 } as const;
