import { Text, View } from 'react-native';
import { Heatmap, LevelRing } from '@/components/charts';
import { Card, Screen, SectionTitle } from '@/components/ui';
import { useStore } from '@/lib/store';
import { ACHIEVEMENTS, compact, fmt } from '@/lib/stats';
import { colors } from '@/lib/theme';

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

      <SectionTitle>Badges</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {ACHIEVEMENTS.map((a) => {
          const v = a.value(totals), done = v >= a.goal;
          return (
            <Card key={a.id} style={{ flexBasis: '47%', flexGrow: 1, gap: 6, opacity: done ? 1 : 0.6, borderColor: done ? colors.limeDark : colors.line }}>
              <Text style={{ fontSize: 28 }}>{a.icon}</Text>
              <Text style={{ color: colors.text, fontWeight: '700' }}>{a.name}</Text>
              <Text style={{ color: colors.muted, fontSize: 12, minHeight: 32 }}>{a.desc}</Text>
              {done ? <Text style={{ color: colors.lime, fontSize: 12, fontWeight: '700' }}>Unlocked</Text> : (
                <View style={{ gap: 4 }}>
                  <View style={{ height: 6, backgroundColor: colors.line, borderRadius: 3, overflow: 'hidden' }}>
                    <View style={{ width: `${Math.min(100, (v / a.goal) * 100)}%`, height: '100%', backgroundColor: colors.limeDark }} />
                  </View>
                  <Text style={{ color: colors.dim, fontSize: 11 }}>{compact(Math.min(v, a.goal))} / {compact(a.goal)}</Text>
                </View>
              )}
            </Card>
          );
        })}
      </View>

      <SectionTitle>Last 6 months</SectionTitle>
      <Card><Heatmap workouts={workouts} /></Card>
    </Screen>
  );
}
