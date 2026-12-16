import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { Card, CardHeader, Chip, Field, Screen } from '@/components/ui';
import { fmt } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { colors, mono } from '@/lib/theme';
import { BARS, PLATES, platesFor } from '@/lib/training';

const PLATE_COLORS = ['#ff453a', '#0a84ff', '#ffd60a', '#30d158', '#f2f2f7', '#ff9f0a', '#98989f'];

export default function Plates() {
  const { settings } = useStore();
  const unit = settings.unit;
  const params = useLocalSearchParams<{ weight?: string }>();
  const [weight, setWeight] = useState(params.weight ?? '');
  const [bar, setBar] = useState(BARS[unit][0]);
  const total = Number(weight.replace(',', '.')) || 0;
  const { perSide, leftover } = platesFor(total, bar, unit);
  const sizes = PLATES[unit];
  const plateHeight = (p: number) => 46 + (p / sizes[0]) * 74;
  const plateColor = (p: number) => PLATE_COLORS[sizes.indexOf(p) % PLATE_COLORS.length];

  return (
    <Screen back title="Plate calculator" subtitle="Plates to load on each side of the bar.">
      <Card style={{ gap: 12 }}>
        <Field label={`Total weight (${unit})`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={unit === 'lb' ? '225' : '100'} autoFocus={!params.weight} />
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6 }}>BAR</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {BARS[unit].map((b) => <Chip key={b} label={b ? `${b} ${unit}` : 'No bar'} active={bar === b} onPress={() => setBar(b)} />)}
        </View>
      </Card>

      <Card style={{ padding: 0 }}>
        <CardHeader title="Each side" />
        <View style={{ padding: 16, gap: 16 }}>
          <View style={{ height: 130, flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 30, height: 12, backgroundColor: '#8e8e93', borderRadius: 3 }} />
            <View style={{ width: 8, height: 28, backgroundColor: '#8e8e93', borderRadius: 2 }} />
            {perSide.map((p, i) => (
              <View key={i} style={{ width: p >= 10 ? 18 : 12, height: plateHeight(p), marginLeft: 2, borderRadius: 4, backgroundColor: plateColor(p) }} />
            ))}
            <View style={{ flex: 1, height: 12, backgroundColor: '#8e8e93', borderTopRightRadius: 3, borderBottomRightRadius: 3, marginLeft: 2 }} />
          </View>
          {total && total < bar ? (
            <Text style={{ color: colors.muted, fontSize: 14 }}>That’s less than the bar.</Text>
          ) : perSide.length ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {sizes.filter((p) => perSide.includes(p)).map((p) => (
                <View key={p} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.panel2, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 }}>
                  <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: plateColor(p) }} />
                  <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700', ...mono }}>{perSide.filter((x) => x === p).length} × {fmt(p, 2)}</Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={{ color: colors.muted, fontSize: 14 }}>{total ? 'Just the bar.' : 'Enter a weight.'}</Text>
          )}
          {leftover ? <Text style={{ color: colors.orange, fontSize: 13 }}>{fmt(leftover * 2, 2)} {unit} can’t be made with standard plates.</Text> : null}
        </View>
      </Card>
    </Screen>
  );
}
