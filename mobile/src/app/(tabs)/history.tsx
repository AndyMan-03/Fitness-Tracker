import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { MonthCalendar } from '@/components/MonthCalendar';
import { Card, Chip, Empty, Field, Screen, WorkoutRow } from '@/components/ui';
import { confirm } from '@/lib/platform';
import { startingSets, useStartWorkout, useStore } from '@/lib/store';
import { parseDate } from '@/lib/stats';
import { colors } from '@/lib/theme';

export default function History() {
  const { workouts, snapshot, deleteWorkout } = useStore();
  const startWorkout = useStartWorkout();
  const [query, setQuery] = useState('');
  const [calendar, setCalendar] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const list = calendar ? (day ? workouts.filter((w) => w.performedOn === day) : []) : q ? workouts.filter((w) => [w.title, w.notes, w.activity, ...w.sets.map((x) => x.exercise)].some((t) => (t || '').toLowerCase().includes(q))) : workouts;

  return (
    <Screen title="History" subtitle={q ? `${list.length} of ${workouts.length} workouts match` : `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'} · tap one for options`}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Chip label="List" active={!calendar} onPress={() => setCalendar(false)} />
        <Chip label="Calendar" active={calendar} onPress={() => setCalendar(true)} />
      </View>
      {calendar ? (
        <MonthCalendar workouts={workouts} selected={day} onSelect={(d) => setDay((cur) => (cur === d ? null : d))} />
      ) : (
        <Field placeholder="Search workouts, exercises, notes" value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCorrect={false} />
      )}
      {calendar && !day ? null : (
      <Card style={{ paddingVertical: 4 }}>
        {list.length ? list.map((w) => (
          <WorkoutRow key={w.id} workout={w} prs={snapshot.prs.get(w.id)}
            onRepeat={w.sets.length ? () => startWorkout(w.title, startingSets(workouts, [...new Set(w.sets.map((x) => x.exercise))])) : undefined}
            onEdit={() => router.push({ pathname: '/log', params: { id: w.id } })}
            onDelete={async () => (await confirm('Delete workout?', `${w.title} will be removed.`, 'Delete')) && deleteWorkout(w.id)} />
        )) : calendar && day
          ? <Empty icon="calendar-outline" title="Rest day" text={`Nothing logged on ${parseDate(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}.`} />
          : workouts.length
          ? <Empty icon="search" title="No matching workouts" text="Try a different workout or exercise name." />
          : <Empty icon="time" title="No sessions logged yet" text="Your workouts will show up here once you log them." />}
      </Card>
      )}
      {list.length ? <Text style={{ color: colors.dim, fontSize: 12, textAlign: 'center' }}>♥ = imported from Apple Health</Text> : null}
    </Screen>
  );
}
