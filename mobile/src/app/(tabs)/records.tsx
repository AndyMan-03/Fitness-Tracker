import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Empty, Field, Screen } from '@/components/ui';
import { exerciseByName } from '@/lib/library';
import { fmt, parseDate, type ExerciseStats } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { colors, mono } from '@/lib/theme';

const shortDate = (iso: string) => parseDate(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/** The date this exercise's headline record was set: heaviest weight, or most reps if it's bodyweight. */
const recordDate = (x: ExerciseStats) => (x.best.weight > 0 ? x.bestDates.weight : x.bestDates.reps) ?? '';

export default function Records() {
  const { snapshot, settings } = useStore();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const records = snapshot.stats
    .filter((x) => x.best.weight > 0 || x.best.reps > 0)
    .filter((x) => !q || x.name.toLowerCase().includes(q))
    .sort((a, b) => recordDate(b).localeCompare(recordDate(a)));

  return (
    <Screen title="Records" subtitle={`Your best lift for ${snapshot.totals.exercises} exercise${snapshot.totals.exercises === 1 ? '' : 's'}, newest first.`}>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Records set</Text>
          <Text style={[{ color: colors.orange, fontSize: 32, fontWeight: '700' }, mono]}>{snapshot.totals.prCount}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text style={{ color: colors.muted, fontSize: 13 }}>Exercises</Text>
          <Text style={[{ color: colors.blue, fontSize: 32, fontWeight: '700' }, mono]}>{snapshot.totals.exercises}</Text>
        </Card>
      </View>
      {snapshot.stats.length > 6 ? <Field placeholder="Search exercises" value={query} onChangeText={setQuery} autoCorrect={false} /> : null}
      {records.length ? (
        <Card style={{ paddingVertical: 4 }}>
          {records.map((x, i) => {
            const weighted = x.best.weight > 0;
            const ex = exerciseByName(x.name);
            const best = weighted ? `${fmt(x.best.weight, 2)} ${settings.unit}` : `${x.best.reps} reps`;
            return (
              <Pressable key={x.key} disabled={!ex} onPress={() => ex && router.push(`/exercise/${ex.id}`)} accessibilityRole={ex ? 'button' : undefined}
                accessibilityLabel={`${x.name}: ${best}`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: i < records.length - 1 ? 1 : 0, borderBottomColor: colors.line }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#3a2a0a', alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="trophy" size={18} color={colors.orange} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>{x.name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13 }} numberOfLines={1}>
                    {recordDate(x) ? shortDate(recordDate(x)) : ''}{weighted && x.best.e1rm ? ` · est. 1RM ${fmt(x.best.e1rm)} ${settings.unit}` : ''}
                  </Text>
                </View>
                <Text style={[{ color: colors.orange, fontSize: 18, fontWeight: '700' }, mono]}>{best}</Text>
              </Pressable>
            );
          })}
        </Card>
      ) : (
        <Card>
          <Empty icon="trophy-outline" title={q ? 'Nothing found' : 'No records yet'}
            text={q ? 'Try another search.' : 'Log a workout with sets and your best lift for each exercise shows up here.'} />
        </Card>
      )}
    </Screen>
  );
}
