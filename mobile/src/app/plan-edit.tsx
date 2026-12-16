import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ExerciseArt } from '@/components/library';
import { Button, Card, CardHeader, Field, Screen } from '@/components/ui';
import { customPlan } from '@/lib/custom';
import { exerciseById, searchExercises } from '@/lib/library';
import { confirm } from '@/lib/platform';
import { uid, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

type Draft = { exerciseId: string; sets: string; target: string; rest: string };

export default function PlanEdit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { customPlans, saveCustomPlan, deleteCustomPlan, celebrate } = useStore();
  const existing = id ? customPlans.find((p) => p.id === id) : undefined;
  const [name, setName] = useState(existing?.name ?? '');
  const [blocks, setBlocks] = useState<Draft[]>(
    existing?.blocks.map((b) => ({ exerciseId: b.exerciseId, sets: String(b.sets), target: b.target, rest: String(b.rest) })) ?? [],
  );
  const [query, setQuery] = useState('');
  const results = query.trim() ? searchExercises(query, null).slice(0, 8) : [];

  const patch = (i: number, p: Partial<Draft>) => setBlocks((bs) => bs.map((b, j) => (j === i ? { ...b, ...p } : b)));
  const moveBlock = (i: number, d: number) => setBlocks((bs) => {
    const j = i + d;
    if (j < 0 || j >= bs.length) return bs;
    const next = [...bs];
    [next[i], next[j]] = [next[j], next[i]];
    return next;
  });
  const add = (exerciseId: string) => { setBlocks((bs) => [...bs, { exerciseId, sets: '3', target: '8–12', rest: '60' }]); setQuery(''); };

  const save = () => {
    if (!name.trim()) return celebrate('Give your workout a name.');
    if (!blocks.length) return celebrate('Add at least one exercise.');
    const int = (v: string, fallback: number, max: number) => Math.min(max, Math.max(0, Math.round(Number(v)))) || fallback;
    const plan = customPlan(existing?.id ?? `custom_${uid()}`, name, blocks.map((b) => ({
      exerciseId: b.exerciseId, sets: int(b.sets, 3, 20), target: b.target.trim() || '8–12', rest: int(b.rest, 60, 600),
    })));
    saveCustomPlan(plan);
    celebrate(existing ? 'Workout saved' : 'Workout created');
    if (existing) router.back();
    else router.replace(`/plan/${plan.id}`);
  };

  const remove = async () => {
    if (!existing || !(await confirm('Delete workout?', `${existing.name} will be removed.`, 'Delete'))) return;
    deleteCustomPlan(existing.id);
    router.replace('/library');
  };

  return (
    <Screen back title={existing ? 'Edit workout' : 'New workout'}>
      <Field label="Name" value={name} onChangeText={setName} placeholder="e.g. Arm Day" />

      <Card style={{ padding: 0 }}>
        <CardHeader title={`Exercises (${blocks.length})`} />
        <View style={{ padding: 12, gap: 12 }}>
          {blocks.map((b, i) => {
            const ex = exerciseById(b.exerciseId);
            return (
              <View key={`${b.exerciseId}-${i}`} style={{ gap: 8, paddingBottom: 12, borderBottomWidth: i < blocks.length - 1 ? 1 : 0, borderBottomColor: colors.line }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  {ex ? <ExerciseArt id={ex.id} image={ex.image} label={ex.name} width={56} /> : null}
                  <Text style={{ flex: 1, color: colors.text, fontWeight: '700', fontSize: 15 }} numberOfLines={2}>{ex?.name ?? b.exerciseId}</Text>
                  <Pressable onPress={() => moveBlock(i, -1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move ${ex?.name} up`}><Ionicons name="arrow-up" size={20} color={colors.muted} /></Pressable>
                  <Pressable onPress={() => moveBlock(i, 1)} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Move ${ex?.name} down`}><Ionicons name="arrow-down" size={20} color={colors.muted} /></Pressable>
                  <Pressable onPress={() => setBlocks((bs) => bs.filter((_, j) => j !== i))} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Remove ${ex?.name}`}><Ionicons name="close-circle" size={22} color={colors.danger} /></Pressable>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Field label="Sets" value={b.sets} onChangeText={(v) => patch(i, { sets: v })} keyboardType="number-pad" style={{ flex: 1 }} />
                  <Field label="Reps goal" value={b.target} onChangeText={(v) => patch(i, { target: v })} placeholder="8–12" style={{ flex: 1.3 }} />
                  <Field label="Rest (s)" value={b.rest} onChangeText={(v) => patch(i, { rest: v })} keyboardType="number-pad" style={{ flex: 1 }} />
                </View>
              </View>
            );
          })}
          <Field placeholder="Search exercises to add" value={query} onChangeText={setQuery} autoCorrect={false} />
          {results.map((e) => (
            <Pressable key={e.id} onPress={() => add(e.id)} accessibilityRole="button" accessibilityLabel={`Add ${e.name}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <ExerciseArt id={e.id} image={e.image} label={e.name} width={48} />
              <Text style={{ flex: 1, color: colors.text, fontWeight: '600' }} numberOfLines={1}>{e.name}</Text>
              <Ionicons name="add-circle" size={22} color={colors.lime} />
            </Pressable>
          ))}
        </View>
      </Card>

      <Button label="Save workout" icon="checkmark" onPress={save} style={{ paddingVertical: 16 }} />
      {existing ? <Button label="Delete workout" icon="trash-outline" variant="danger" onPress={remove} /> : null}
    </Screen>
  );
}
