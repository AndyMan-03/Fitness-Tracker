import { router } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';
import { Card, Empty, Field, Screen, WorkoutRow } from '@/components/ui';
import { confirm, unlockAudio } from '@/lib/platform';
import { startingSets, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function History() {
  const { workouts, snapshot, deleteWorkout, live, setLive } = useStore();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = q ? workouts.filter((w) => [w.title, w.notes, w.activity, ...w.sets.map((x) => x.exercise)].some((t) => (t || '').toLowerCase().includes(q))) : workouts;

  return (
    <Screen title="History" subtitle={q ? `${list.length} of ${workouts.length} workouts match` : `${workouts.length} ${workouts.length === 1 ? 'workout' : 'workouts'} · tap one for options`}>
      <Field placeholder="Search workouts, exercises, notes" value={query} onChangeText={setQuery} clearButtonMode="while-editing" autoCorrect={false} />
      <Card style={{ paddingVertical: 4 }}>
        {list.length ? list.map((w) => (
          <WorkoutRow key={w.id} workout={w} prs={snapshot.prs.get(w.id)}
            onRepeat={w.sets.length ? async () => {
              unlockAudio();
              if (live && !(await confirm('Workout in progress', 'Discard the current workout and start this one?', 'Discard'))) return;
              setLive({ title: w.title, startedAt: Date.now(), restEndsAt: null, restTotal: 0, sets: startingSets(workouts, [...new Set(w.sets.map((x) => x.exercise))]) });
              router.push('/live');
            } : undefined}
            onEdit={() => router.push({ pathname: '/log', params: { id: w.id } })}
            onDelete={async () => (await confirm('Delete workout?', `${w.title} will be removed.`, 'Delete')) && deleteWorkout(w.id)} />
        )) : workouts.length
          ? <Empty icon="search" title="No matching workouts" text="Try a different workout or exercise name." />
          : <Empty icon="time" title="No sessions logged yet" text="Your workouts will show up here once you log them." />}
      </Card>
      {list.length ? <Text style={{ color: colors.dim, fontSize: 12, textAlign: 'center' }}>♥ = imported from Apple Health</Text> : null}
    </Screen>
  );
}
