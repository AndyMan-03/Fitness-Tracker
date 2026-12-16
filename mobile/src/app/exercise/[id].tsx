import { useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { ExerciseArt, PlanCard, Pill } from '@/components/library';
import { Button, Card, Empty, Screen, SectionTitle, Stat, s } from '@/components/ui';
import { exerciseById, plansUsing, pretty } from '@/lib/library';
import { exerciseKey, fmt } from '@/lib/stats';
import { startingSets, uid, useStartWorkout, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workouts, snapshot, settings, live, setLive, celebrate } = useStore();
  const start = useStartWorkout();
  const ex = exerciseById(id);

  if (!ex) {
    return <Screen back title="Exercise not found"><Card><Empty icon="search" title="Not in the library" text="This exercise may have been removed." /></Card></Screen>;
  }
  const stats = snapshot.stats.find((x) => x.key === exerciseKey(ex.name));
  const used = plansUsing(ex.id);
  const sets = startingSets(workouts, [ex.name]);

  const addToLive = () => {
    setLive((l) => l && { ...l, sets: [...l.sets, ...sets.map((x) => ({ ...x, id: uid(), done: false }))] });
    celebrate(`Added ${ex.name} to ${live?.title || 'your workout'}`);
  };

  return (
    <Screen back title={ex.name} subtitle={ex.muscles.map(pretty).join(' · ')}>
      <ExerciseArt image={ex.image} label={`${ex.name} illustration`} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pill icon="body-outline" label={pretty(ex.category)} />
        <Pill icon="barbell-outline" label={pretty(ex.equipment)} />
        <Pill icon="speedometer-outline" label={pretty(ex.difficulty)} />
        <Pill icon="swap-horizontal" label={pretty(ex.pattern)} />
      </View>
      <Card style={{ gap: 8 }}>
        <Text style={s.section}>How to do it</Text>
        <Text style={{ color: colors.text, fontSize: 15, lineHeight: 23 }}>{ex.instructions}</Text>
        <Text style={{ color: colors.dim, fontSize: 12, lineHeight: 18 }}>Pick a load you can control and stop if you feel sharp pain.</Text>
      </Card>
      {live
        ? <Button label={`Add to ${live.title || 'current workout'}`} icon="add-circle-outline" onPress={addToLive} />
        : <Button label="Start a workout with this" icon="play" variant="ghost" onPress={() => start(ex.name, sets)} />}

      {stats ? (
        <>
          <SectionTitle>Your records</SectionTitle>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {stats.best.weight ? <Stat label="Heaviest" value={fmt(stats.best.weight, 2)} unit={settings.unit} /> : null}
            <Stat label="Most reps" value={stats.best.reps} />
            <Stat label="Sessions" value={stats.sessions.length} />
          </View>
        </>
      ) : null}

      {used.length ? (
        <>
          <SectionTitle>In these workouts</SectionTitle>
          <View style={{ gap: 10 }}>{used.map((p) => <PlanCard key={p.id} plan={p} />)}</View>
        </>
      ) : null}
    </Screen>
  );
}
