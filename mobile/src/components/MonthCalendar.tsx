import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card } from '@/components/ui';
import { localISODate, monthGrid, type Workout } from '@/lib/stats';
import { colors, mono } from '@/lib/theme';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthCalendar({ workouts, selected, onSelect }: { workouts: Workout[]; selected: string | null; onSelect: (day: string) => void }) {
  const now = new Date();
  const [cursor, setCursor] = useState({ y: now.getFullYear(), m: now.getMonth() });
  const today = localISODate(now);
  const byDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of workouts) map.set(w.performedOn, (map.get(w.performedOn) ?? 0) + 1);
    return map;
  }, [workouts]);
  const cells = monthGrid(cursor.y, cursor.m);
  const prefix = `${cursor.y}-${String(cursor.m + 1).padStart(2, '0')}`;
  const inMonth = workouts.filter((w) => w.performedOn.startsWith(prefix));
  const minutes = inMonth.reduce((n, w) => n + (w.duration || 0), 0);
  const move = (d: number) => setCursor(({ y, m }) => ({ y: y + Math.floor((m + d) / 12), m: (((m + d) % 12) + 12) % 12 }));
  const title = new Date(cursor.y, cursor.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  return (
    <Card style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
          <Text style={{ color: colors.muted, fontSize: 13, ...mono }}>
            {inMonth.length} {inMonth.length === 1 ? 'workout' : 'workouts'} · {Math.floor(minutes / 60)}h {minutes % 60}m
          </Text>
        </View>
        <Pressable onPress={() => move(-1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Previous month" style={{ padding: 6 }}>
          <Ionicons name="chevron-back" size={22} color={colors.lime} />
        </Pressable>
        <Pressable onPress={() => move(1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Next month" style={{ padding: 6 }}>
          <Ionicons name="chevron-forward" size={22} color={colors.lime} />
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row' }}>
        {WEEKDAYS.map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', color: colors.dim, fontSize: 12, fontWeight: '700' }}>{d}</Text>)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>
        {cells.map((day, i) => {
          if (!day) return <View key={i} style={{ width: `${100 / 7}%` }} />;
          const count = byDay.get(day) ?? 0;
          const isSel = day === selected, isToday = day === today;
          return (
            <View key={day} style={{ width: `${100 / 7}%`, alignItems: 'center' }}>
              <Pressable onPress={() => onSelect(day)} accessibilityRole="button" accessibilityState={{ selected: isSel }}
                accessibilityLabel={`${day}${count ? `, ${count} ${count === 1 ? 'workout' : 'workouts'}` : ''}`}
                style={{
                  width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: count ? colors.lime : 'transparent',
                  borderWidth: 2, borderColor: isSel ? colors.text : isToday && !count ? colors.lime : 'transparent',
                }}>
                <Text style={{ color: count ? colors.bg : isToday ? colors.lime : colors.text, fontSize: 15, fontWeight: count || isToday ? '800' : '500', ...mono }}>
                  {Number(day.slice(8))}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
      <Text style={{ color: colors.dim, fontSize: 12 }}>Tap a day to see its workouts.</Text>
    </Card>
  );
}
