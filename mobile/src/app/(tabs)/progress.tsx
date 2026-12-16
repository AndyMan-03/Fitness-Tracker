import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { LineChart } from '@/components/charts';
import { Card, Chip, Empty, Screen, SectionTitle } from '@/components/ui';
import { useStore } from '@/lib/store';
import { compact, fmt, parseDate, type Session } from '@/lib/stats';
import { colors, mono } from '@/lib/theme';

const METRICS = {
  e1rm: { label: 'Est. 1RM', get: (x: Session) => x.e1rm, weight: true },
  weight: { label: 'Top weight', get: (x: Session) => x.topWeight, weight: true },
  volume: { label: 'Volume', get: (x: Session) => x.volume, weight: true },
  reps: { label: 'Best reps', get: (x: Session) => x.maxReps, weight: false },
};
type Metric = keyof typeof METRICS;

export default function Progress() {
  const { snapshot, settings } = useStore();
  const { stats } = snapshot;
  const [selected, setSelected] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('e1rm');
  const [width, setWidth] = useState(320);
  const ex = stats.find((x) => x.key === selected) ?? stats[0];
  const unit = settings.unit;

  if (!ex) {
    return (
      <Screen title="Progress" subtitle="Personal records and trends for every exercise.">
        <Card><Empty icon="trending-up" title="No exercises yet" text="Log a workout with sets and your records and charts will show up here." /></Card>
      </Screen>
    );
  }

  const bodyweight = ex.best.weight === 0;
  const m = bodyweight ? METRICS.reps : METRICS[metric];
  const points = ex.sessions.map((x) => ({ date: x.date, value: m.get(x) }));
  const first = points[0]?.value ?? 0, last = points[points.length - 1]?.value ?? 0;
  const change = first ? ((last - first) / first) * 100 : 0;
  const records: [string, string, string | undefined][] = bodyweight
    ? [['Most reps', `${ex.best.reps}`, ex.bestDates.reps], ['Sessions', `${ex.sessions.length}`, undefined]]
    : [
        ['Heaviest', `${fmt(ex.best.weight, 2)} ${unit}`, ex.bestDates.weight],
        ['Est. 1RM', `${fmt(ex.best.e1rm, 1)} ${unit}`, ex.bestDates.e1rm],
        ['Most reps', `${ex.best.reps}`, ex.bestDates.reps],
        ['Best volume', `${compact(ex.best.volume)} ${unit}`, ex.bestDates.volume],
      ];

  return (
    <Screen title="Progress" subtitle={`${stats.length} exercises tracked`}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {stats.map((x) => <Chip key={x.key} label={x.name} active={x.key === ex.key} onPress={() => setSelected(x.key)} />)}
      </ScrollView>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {records.map(([label, value, date]) => (
          <Card key={label} style={{ flexBasis: '47%', flexGrow: 1, padding: 14, gap: 4 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6 }}>{label.toUpperCase()}</Text>
            <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', ...mono }}>{value}</Text>
            <Text style={{ color: colors.dim, fontSize: 11 }}>{date ? parseDate(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ' '}</Text>
          </Card>
        ))}
      </View>

      <Card style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{m.label}</Text>
          {points.length > 1 ? (
            <Text style={{ color: change >= 0 ? colors.lime : colors.danger, fontWeight: '700' }}>{change >= 0 ? '+' : ''}{fmt(change, 1)}%</Text>
          ) : null}
        </View>
        {!bodyweight ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {(Object.keys(METRICS) as Metric[]).map((k) => <Chip key={k} label={METRICS[k].label} active={k === metric} onPress={() => setMetric(k)} />)}
          </ScrollView>
        ) : null}
        <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
          <LineChart points={points} width={width} />
        </View>
      </Card>

      <SectionTitle>Sessions</SectionTitle>
      <Card style={{ paddingVertical: 4 }}>
        {[...ex.sessions].reverse().slice(0, 12).map((x) => (
          <View key={`${x.workoutId}`} style={{ flexDirection: 'row', paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: colors.line }}>
            <Text style={{ color: colors.text, flex: 1, fontWeight: '600' }}>{parseDate(x.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
            <Text style={{ color: colors.muted, ...mono }}>{x.sets} sets · {bodyweight ? `${x.maxReps} reps` : `${fmt(x.topWeight, 2)} ${unit}`}</Text>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
