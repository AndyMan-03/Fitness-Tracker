import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ExerciseCard, PlanCard } from '@/components/library';
import { Card, Chip, Empty, Screen, s } from '@/components/ui';
import { EXERCISE_CATEGORIES, EXERCISES, PLAN_FOCUSES, PLANS, pretty, searchExercises, searchPlans } from '@/lib/library';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

type Tab = 'plans' | 'exercises';

export default function Library() {
  const { workouts } = useStore();
  const [tab, setTab] = useState<Tab>('plans');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<string | null>(null);
  const filters = tab === 'plans' ? PLAN_FOCUSES : EXERCISE_CATEGORIES;
  const plans = tab === 'plans' ? searchPlans(query, filter) : [];
  const exercises = tab === 'exercises' ? searchExercises(query, filter) : [];
  const timesDone = (name: string) => workouts.filter((w) => w.title === name).length;

  const switchTab = (next: Tab) => { setTab(next); setFilter(null); };

  return (
    <Screen title="Library" subtitle={`${PLANS.length} workouts and ${EXERCISES.length} exercises with how-to cards.`}>
      <View style={{ flexDirection: 'row', backgroundColor: colors.panel2, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: colors.line }}>
        {(['plans', 'exercises'] as const).map((t) => (
          <Pressable key={t} onPress={() => switchTab(t)} accessibilityRole="tab" accessibilityState={{ selected: tab === t }}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: tab === t ? colors.lime : 'transparent' }}>
            <Text style={{ color: tab === t ? colors.bg : colors.text, fontWeight: '700' }}>{t === 'plans' ? 'Workouts' : 'Exercises'}</Text>
          </Pressable>
        ))}
      </View>
      <TextInput style={s.input} value={query} onChangeText={setQuery} placeholderTextColor={colors.dim} autoCorrect={false} clearButtonMode="while-editing"
        placeholder={tab === 'plans' ? 'Search workouts or exercises' : 'Search exercises or muscles'} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        <Chip label="All" active={!filter} onPress={() => setFilter(null)} />
        {filters.map((f) => <Chip key={f} label={pretty(f)} active={filter === f} onPress={() => setFilter(filter === f ? null : f)} />)}
      </ScrollView>
      <View style={{ gap: 10 }}>
        {plans.map((p) => <PlanCard key={p.id} plan={p} timesDone={timesDone(p.name)} />)}
        {exercises.map((e) => <ExerciseCard key={e.id} exercise={e} />)}
      </View>
      {!plans.length && !exercises.length ? (
        <Card><Empty icon="search" title="Nothing found" text="Try another search or filter." /></Card>
      ) : null}
    </Screen>
  );
}
