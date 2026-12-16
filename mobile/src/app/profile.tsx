import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { LineChart } from '@/components/charts';
import { Button, Card, CardHeader, Field, Screen } from '@/components/ui';
import { confirm } from '@/lib/platform';
import { addWeighIn, ageFrom, fromKg, heightToCm, removeWeighIn, toKg } from '@/lib/profile';
import { fmt, localISODate, parseDate } from '@/lib/stats';
import { useStore } from '@/lib/store';
import { colors, mono } from '@/lib/theme';

const longDate = (d: string) => parseDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export default function ProfileScreen() {
  const { profile, updateProfile, settings, celebrate } = useStore();
  const unit = settings.unit;
  const imperial = unit === 'lb';
  const totalIn = profile.heightCm ? Math.round(profile.heightCm / 2.54) : null;
  const [ft, setFt] = useState(totalIn ? String(Math.floor(totalIn / 12)) : '');
  const [inch, setInch] = useState(totalIn ? String(totalIn % 12) : '');
  const [cm, setCm] = useState(profile.heightCm ? String(Math.round(profile.heightCm)) : '');
  const [age, setAge] = useState(ageFrom(profile.birthYear)?.toString() ?? '');
  const [weight, setWeight] = useState('');
  const [width, setWidth] = useState(320);

  const saveBody = () => {
    const heightCm = imperial ? heightToCm('lb', ft, inch) : heightToCm('kg', cm);
    const years = Number(age);
    if ((ft || inch || cm) && !heightCm) return celebrate('Enter a valid height.');
    if (age && !(years >= 5 && years <= 120)) return celebrate('Enter a valid age.');
    updateProfile({ heightCm, birthYear: age ? new Date().getFullYear() - Math.round(years) : null });
    celebrate('Profile saved');
  };

  const logWeight = () => {
    const v = Number(weight.replace(',', '.'));
    if (!(v > 0 && v < (imperial ? 1000 : 450))) return celebrate('Enter a valid weight.');
    updateProfile({ weights: addWeighIn(profile.weights, localISODate(), toKg(v, unit)) });
    setWeight('');
    celebrate('Weight logged');
  };

  const remove = async (date: string) => {
    if (await confirm('Delete weigh-in?', longDate(date), 'Delete')) updateProfile({ weights: removeWeighIn(profile.weights, date) });
  };

  const points = profile.weights.map((w) => ({ date: w.date, value: Math.round(fromKg(w.kg, unit) * 10) / 10 }));

  return (
    <Screen back title="Profile" subtitle="Your personal stats. Shown on Home.">
      <Card style={{ padding: 0 }}>
        <CardHeader title="Body" />
        <View style={{ padding: 16, gap: 12 }}>
          {imperial ? (
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Field label="Height (ft)" value={ft} onChangeText={setFt} keyboardType="number-pad" placeholder="5" style={{ flex: 1 }} />
              <Field label="(in)" value={inch} onChangeText={setInch} keyboardType="number-pad" placeholder="10" style={{ flex: 1 }} />
            </View>
          ) : (
            <Field label="Height (cm)" value={cm} onChangeText={setCm} keyboardType="number-pad" placeholder="178" />
          )}
          <Field label="Age" value={age} onChangeText={setAge} keyboardType="number-pad" placeholder="30" />
          <Button label="Save" icon="checkmark" onPress={saveBody} />
        </View>
      </Card>

      <Card style={{ padding: 0 }}>
        <CardHeader title="Weight" />
        <View style={{ padding: 16, gap: 12 }}>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <Field label={`Today's weight (${unit})`} value={weight} onChangeText={setWeight} keyboardType="decimal-pad" placeholder={imperial ? '180' : '82'}
              onSubmitEditing={logWeight} style={{ flex: 1 }} />
            <Button label="Log" icon="add" onPress={logWeight} />
          </View>
          {points.length ? (
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              <LineChart points={points} width={width} color={colors.orange} />
            </View>
          ) : (
            <Text style={{ color: colors.muted, fontSize: 14 }}>Log your weight now and then to see a trend.</Text>
          )}
          {[...profile.weights].reverse().slice(0, 20).map((w) => (
            <View key={w.date} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: colors.line }}>
              <Text style={{ color: colors.text, flex: 1, fontWeight: '600' }}>{longDate(w.date)}</Text>
              <Text style={{ color: colors.muted, ...mono, marginRight: 12 }}>{fmt(fromKg(w.kg, unit), 1)} {unit}</Text>
              <Pressable onPress={() => remove(w.date)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Delete ${longDate(w.date)}`}>
                <Ionicons name="trash-outline" size={18} color={colors.dim} />
              </Pressable>
            </View>
          ))}
        </View>
      </Card>
    </Screen>
  );
}
