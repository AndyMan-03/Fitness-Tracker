import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { Sparkline } from '@/components/charts';
import { Button, Card, CardHeader } from '@/components/ui';
import { ageFrom, bmi, formatHeight, fromCm, fromKg, lengthUnit, measureTrend } from '@/lib/profile';
import { fmt, parseDate } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { colors, mono } from '@/lib/theme';

const shortDate = (d: string) => parseDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function ProfileCard() {
  const { profile, settings } = useStore();
  const unit = settings.unit;
  const { weights, heightCm, birthYear } = profile;
  const latest = weights[weights.length - 1];
  const first = weights[0];
  const open = () => router.push('/profile');

  const waist = measureTrend(profile.measurements, 'waist'), fat = measureTrend(profile.measurements, 'bodyFat');
  if (!latest && !heightCm && !birthYear && !waist && !fat) {
    return (
      <Card style={{ padding: 0 }}>
        <CardHeader title="Profile" onPress={open} />
        <View style={{ padding: 16, paddingTop: 12, gap: 12 }}>
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Add your height, age and weight to track your body weight here.</Text>
          <Button label="Add your stats" icon="person-add-outline" variant="ghost" onPress={open} />
        </View>
      </Card>
    );
  }

  const change = latest && first && latest !== first ? fromKg(latest.kg - first.kg, unit) : null;
  const extras = [
    ['Height', formatHeight(heightCm, unit)],
    ['Age', ageFrom(birthYear)?.toString() ?? null],
    ['BMI', bmi(heightCm, latest?.kg)?.toFixed(1) ?? null],
    ['Waist', waist ? `${fmt(fromCm(waist.value, unit), 1)} ${lengthUnit(unit)}` : null],
    ['Body fat', fat ? `${fmt(fat.value, 1)}%` : null],
  ].filter((x): x is [string, string] => !!x[1]);

  return (
    <Card style={{ padding: 0 }}>
      <CardHeader title="Profile" onPress={open} />
      <View style={{ padding: 16, paddingTop: 10, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 13 }}>{latest ? `Weight · ${shortDate(latest.date)}` : 'Weight'}</Text>
            <Text style={{ color: colors.orange, fontSize: 30, fontWeight: '700', ...mono }}>
              {latest ? fmt(fromKg(latest.kg, unit), 1) : '—'}<Text style={{ fontSize: 16 }}> {unit.toUpperCase()}</Text>
            </Text>
            {change !== null ? (
              <Text style={{ color: colors.muted, fontSize: 13 }}>
                {change > 0 ? '+' : change < 0 ? '−' : ''}{fmt(Math.abs(change), 1)} {unit} since {shortDate(first.date)}
              </Text>
            ) : null}
          </View>
          <Sparkline values={weights.slice(-30).map((w) => w.kg)} color={colors.orange} />
        </View>
        {extras.length ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {extras.map(([label, value]) => (
              <View key={label} style={{ flexGrow: 1, flexBasis: '30%', backgroundColor: colors.panel2, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 12 }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700', ...mono }}>{value}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}
