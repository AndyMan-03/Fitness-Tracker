import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, Pressable, Text, View } from 'react-native';
import { ExerciseArt, Pill, focusIcon } from '@/components/library';
import { Button, Card, Empty, Screen, SectionTitle, Stat, s } from '@/components/ui';
import { equipmentSummary, exerciseById, planById, planSets, pretty } from '@/lib/library';
import { lastSetFor } from '@/lib/stats';
import { useStartWorkout, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { workouts, settings, customPlans } = useStore();
  const start = useStartWorkout();
  const plan = planById(id) ?? customPlans.find((p) => p.id === id);
  const custom = !!plan && !planById(id);

  if (!plan) {
    return <Screen back title="Workout not found"><Card><Empty icon="search" title="Not in the library" text="This workout may have been removed." /></Card></Screen>;
  }
  const totalSets = plan.blocks.reduce((n, b) => n + b.sets, 0);
  const timesDone = workouts.filter((w) => w.title === plan.name).length;

  return (
    <Screen back title={plan.name} subtitle={`${plan.program ? `${plan.program} · ` : ''}${pretty(plan.level)} · about ${plan.minutes} min`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pill icon={focusIcon(plan.focus)} label={pretty(plan.focus)} />
        <Pill icon="barbell-outline" label={equipmentSummary(plan.equipment)} />
      </View>
      <Button label="Start this workout" icon="play" onPress={() => start(plan.name, planSets(plan, workouts))} style={{ paddingVertical: 17 }} />
      {custom ? <Button label="Edit workout" icon="create-outline" variant="ghost" onPress={() => router.push(`/plan-edit?id=${plan.id}`)} /> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Stat label="Exercises" value={plan.blocks.length} />
        <Stat label="Sets" value={totalSets} />
        <Stat label="Done" value={timesDone} unit={timesDone === 1 ? 'time' : 'times'} />
      </View>
      {plan.notes ? (
        <Card style={{ flexDirection: 'row', gap: 10 }}>
          <Ionicons name="information-circle-outline" size={20} color={colors.lime} />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 21 }}>{plan.notes}</Text>
            {plan.source ? (
              <Text onPress={() => Linking.openURL(plan.source!.url)} accessibilityRole="link" style={{ color: colors.lime, fontSize: 13, fontWeight: '600' }}>
                Source: {plan.source.title}
              </Text>
            ) : null}
          </View>
        </Card>
      ) : null}

      <SectionTitle>Exercises</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {plan.blocks.map((b, i) => {
          const ex = exerciseById(b.exerciseId);
          if (!ex) return null;
          const prev = lastSetFor(workouts, ex.name);
          return (
            <Pressable key={`${b.exerciseId}-${i}`} onPress={() => router.push(`/exercise/${ex.id}`)} accessibilityRole="button" accessibilityLabel={ex.name}
              style={[s.row, i < plan.blocks.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.line }]}>
              <ExerciseArt id={ex.id} image={ex.image} label={ex.name} width={84} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.rowTitle} numberOfLines={1}>{ex.name}</Text>
                <Text style={s.rowSub}>{b.sets} × {b.target} · {b.rest ? `${b.rest}s rest` : 'Superset with next'}</Text>
                {prev ? <Text style={[s.rowSub, { color: colors.lime }]}>Last: {prev.reps}{prev.weight ? ` × ${prev.weight} ${settings.unit}` : ''}</Text> : null}
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.dim} />
            </Pressable>
          );
        })}
      </Card>
    </Screen>
  );
}
