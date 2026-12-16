import { Text, View } from 'react-native';
import { Heatmap, LevelRing, Medal } from '@/components/charts';
import { Card, CardHeader, Screen, SectionTitle, type IconName } from '@/components/ui';
import { useStore } from '@/lib/store';
import { ACHIEVEMENTS, compact, fmt } from '@/lib/stats';
import { colors } from '@/lib/theme';

const MEDAL_ICONS: Record<string, IconName> = {
  first: 'flag', ten: 'barbell', quarter: 'fitness', century: 'ribbon', streak3: 'flame', streak8: 'flash',
  pr1: 'trophy', pr10: 'medal', hour: 'stopwatch', tenk: 'barbell-outline', ton: 'rocket', variety: 'apps',
  sets500: 'layers', weekend: 'sunny',
};

export default function Awards() {
  const { snapshot, workouts } = useStore();
  const { level, totals, unlocked } = snapshot;
  return (
    <Screen title="Awards" subtitle={`${unlocked.size} of ${ACHIEVEMENTS.length} badges unlocked`}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        <LevelRing pct={level.pct} level={level.level} />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800' }}>{level.title}</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>{fmt(totals.xp)} XP · {fmt(level.next - totals.xp)} to level {level.level + 1}</Text>
          <View style={{ height: 8, backgroundColor: colors.line, borderRadius: 4, overflow: 'hidden' }}>
            <View style={{ width: `${level.pct}%`, height: '100%', backgroundColor: colors.lime }} />
          </View>
        </View>
      </Card>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {totals.xpParts.map(([k, v]) => (
          <Card key={k} style={{ flex: 1, padding: 10, alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{compact(v)}</Text>
            <Text style={{ color: colors.muted, fontSize: 11 }}>{k}</Text>
          </Card>
        ))}
      </View>

      <Card style={{ padding: 0 }}>
        <CardHeader title="Badges" right={<Text style={{ color: colors.muted, fontSize: 13 }}>{unlocked.size} of {ACHIEVEMENTS.length}</Text>} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingVertical: 12 }}>
          {ACHIEVEMENTS.map((a) => {
            const v = a.value(totals), done = v >= a.goal;
            return (
              <View key={a.id} style={{ width: '33.33%', alignItems: 'center', paddingHorizontal: 6, paddingVertical: 10, gap: 4 }}>
                <Medal icon={MEDAL_ICONS[a.id] ?? 'star'} unlocked={done} />
                <Text style={{ color: done ? colors.text : colors.muted, fontWeight: '600', fontSize: 13, textAlign: 'center' }} numberOfLines={1}>{a.name}</Text>
                <Text style={{ color: colors.dim, fontSize: 11, textAlign: 'center' }} numberOfLines={2}>
                  {done ? a.desc : `${compact(Math.min(v, a.goal))} / ${compact(a.goal)}`}
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      <SectionTitle>Last 6 months</SectionTitle>
      <Card><Heatmap workouts={workouts} /></Card>
    </Screen>
  );
}
