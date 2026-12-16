import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Card, Chip, Field, Screen } from '@/components/ui';
import { PLANS, planById } from '@/lib/library';
import { DAY_NAMES, dayIndex, REST } from '@/lib/schedule';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function Planner() {
  const { schedule, setScheduleDay, customPlans } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const results = [...customPlans, ...PLANS].filter((p) => !q || p.name.toLowerCase().includes(q) || (p.program ?? '').toLowerCase().includes(q)).slice(0, 8);
  const today = dayIndex();
  const pick = (i: number, value: string | null) => { setScheduleDay(i, value); setOpen(null); setQuery(''); };

  return (
    <Screen back title="Weekly plan" subtitle="Choose a workout or rest for each day. Today’s pick shows on Home.">
      {DAY_NAMES.map((name, i) => {
        const id = schedule.days[i];
        const plan = id && id !== REST ? planById(id) ?? customPlans.find((p) => p.id === id) : undefined;
        const isOpen = open === i;
        return (
          <Card key={name} style={{ padding: 0 }}>
            <Pressable onPress={() => { setOpen(isOpen ? null : i); setQuery(''); }} accessibilityRole="button" accessibilityLabel={`${name}: ${plan?.name ?? (id === REST ? 'Rest' : 'Not planned')}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: i === today ? colors.lime : colors.muted, fontSize: 13, fontWeight: '700' }}>{name.toUpperCase()}{i === today ? ' · TODAY' : ''}</Text>
                <Text style={{ color: plan ? colors.text : colors.dim, fontSize: 17, fontWeight: '600' }} numberOfLines={1}>
                  {plan?.name ?? (id === REST ? 'Rest day' : 'Not planned')}
                </Text>
              </View>
              <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.dim} />
            </Pressable>
            {isOpen ? (
              <View style={{ paddingHorizontal: 16, paddingBottom: 16, gap: 10 }}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Chip label="Rest day" active={id === REST} onPress={() => pick(i, REST)} />
                  {id ? <Chip label="Clear" onPress={() => pick(i, null)} /> : null}
                </View>
                <Field placeholder="Search workouts" value={query} onChangeText={setQuery} autoCorrect={false} />
                {results.map((p) => (
                  <Pressable key={p.id} onPress={() => pick(i, p.id)} accessibilityRole="button" accessibilityLabel={`Plan ${p.name}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
                    <Ionicons name={p.id === id ? 'checkmark-circle' : 'add-circle-outline'} size={20} color={colors.lime} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{p.name}</Text>
                      <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{p.program ? `${p.program} · ` : ''}{p.minutes} min</Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}
    </Screen>
  );
}
