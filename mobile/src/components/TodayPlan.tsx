import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Button, Card, CardHeader } from '@/components/ui';
import { planById, planSets } from '@/lib/library';
import { DAY_NAMES, dayIndex, REST } from '@/lib/schedule';
import { localISODate, weekStart } from '@/lib/stats';
import { useStartWorkout, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export function TodayPlan() {
  const { schedule, customPlans, workouts } = useStore();
  const start = useStartWorkout();
  const today = dayIndex();
  const find = (id: string | null) => (id && id !== REST ? planById(id) ?? customPlans.find((p) => p.id === id) : undefined);
  const openPlanner = () => router.push('/planner');

  if (!schedule.days.some(Boolean)) {
    return (
      <Card style={{ padding: 0 }}>
        <CardHeader title="Today’s Plan" onPress={openPlanner} />
        <View style={{ padding: 16, paddingTop: 12, gap: 12 }}>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Pick a workout or a rest day for each day of the week.</Text>
          <Button label="Plan my week" icon="calendar-outline" variant="ghost" onPress={openPlanner} />
        </View>
      </Card>
    );
  }

  const id = schedule.days[today];
  const plan = find(id);
  const monday = weekStart();
  const dates = Array.from({ length: 7 }, (_, i) => localISODate(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));
  const trained = new Set(workouts.map((w) => w.performedOn));

  return (
    <Card style={{ padding: 0 }}>
      <CardHeader title="Today’s Plan" onPress={openPlanner} />
      <View style={{ padding: 16, paddingTop: 10, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{DAY_NAMES[today]}</Text>
            <Text style={{ color: plan ? colors.lime : colors.text, fontSize: 24, fontWeight: '700' }} numberOfLines={1}>
              {plan ? plan.name : id === REST ? 'Rest day' : 'Nothing planned'}
            </Text>
            {plan ? <Text style={{ color: colors.muted, fontSize: 13 }}>{plan.minutes} min · {plan.blocks.length} exercises</Text> : null}
          </View>
          {plan ? <Button label="Start" icon="play" onPress={() => start(plan.name, planSets(plan, workouts))} /> : null}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {dates.map((date, i) => {
            const day = schedule.days[i], done = trained.has(date), isToday = i === today;
            const label = `${DAY_NAMES[i]}: ${find(day)?.name ?? (day === REST ? 'Rest' : 'Not planned')}${done ? ', trained' : ''}`;
            return (
              <Pressable key={date} onPress={openPlanner} accessibilityLabel={label} style={{ alignItems: 'center', gap: 4 }}>
                <Text style={{ color: isToday ? colors.text : colors.dim, fontSize: 12, fontWeight: '700' }}>{DAY_NAMES[i][0]}</Text>
                <View style={{
                  width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: done ? colors.lime : 'transparent',
                  borderWidth: 2, borderColor: done ? colors.lime : find(day) ? colors.limeDark : colors.panel2,
                }}>
                  <Text style={{ color: done ? colors.bg : colors.muted, fontSize: 11, fontWeight: '800' }}>{day === REST && !done ? 'R' : ''}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </Card>
  );
}
