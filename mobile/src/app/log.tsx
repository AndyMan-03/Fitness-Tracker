import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, Field, s } from '@/components/ui';
import { uid, useStore } from '@/lib/store';
import { DAY, localISODate, validateWorkout } from '@/lib/stats';
import { EXERCISES } from '@/lib/library';
import { colors } from '@/lib/theme';

type Row = { id: string; exercise: string; reps: string; weight: string };

export default function Log() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { workouts, saveWorkout, settings } = useStore();
  const insets = useSafeAreaInsets();
  const existing = workouts.find((w) => w.id === id);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [date, setDate] = useState(existing?.performedOn ?? localISODate());
  const [duration, setDuration] = useState(existing?.duration ? String(existing.duration) : '');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [rows, setRows] = useState<Row[]>(
    existing?.sets.length
      ? existing.sets.map((x) => ({ id: uid(), exercise: x.exercise, reps: String(x.reps), weight: x.weight ? String(x.weight) : '' }))
      : [{ id: uid(), exercise: '', reps: '', weight: '' }],
  );
  const [focused, setFocused] = useState<string | null>(null);
  const [error, setError] = useState('');

  const names = useMemo(() => [...new Set([...workouts.flatMap((w) => w.sets.map((x) => x.exercise.trim())), ...EXERCISES.map((e) => e.name)])], [workouts]);
  const update = (rid: string, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === rid ? { ...x, ...patch } : x)));
  const addSet = () => setRows((r) => {
    const last = r[r.length - 1];
    return [...r, { id: uid(), exercise: last?.exercise ?? '', reps: last?.reps ?? '', weight: last?.weight ?? '' }];
  });

  const save = () => {
    const result = validateWorkout({ title, performedOn: date, duration, sets: rows });
    if ('error' in result) return setError(result.error);
    saveWorkout({ ...result.value, notes: notes.trim() }, existing?.id);
    router.back();
  };

  const [yesterday] = useState(() => localISODate(new Date(Date.now() - DAY)));
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingTop: Platform.OS === 'web' ? insets.top + 12 : 16, borderBottomWidth: 1, borderBottomColor: colors.line }}>
        <Pressable onPress={() => router.back()} hitSlop={12}><Text style={{ color: colors.muted, fontSize: 16 }}>Cancel</Text></Pressable>
        <Text style={{ flex: 1, textAlign: 'center', color: colors.text, fontWeight: '700', fontSize: 17 }}>{existing ? 'Edit workout' : 'Log workout'}</Text>
        <Pressable onPress={save} hitSlop={12}><Text style={{ color: colors.lime, fontSize: 16, fontWeight: '700' }}>Save</Text></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 40, maxWidth: 640, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        {error ? <Text style={{ color: colors.danger, fontWeight: '600' }}>{error}</Text> : null}
        <Field label="Workout" placeholder="e.g. Push day" value={title} onChangeText={setTitle} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Field label="Date" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" style={{ flex: 1.4 }} autoCorrect={false} />
          <Field label="Minutes" value={duration} onChangeText={setDuration} keyboardType="number-pad" placeholder="45" style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Today" active={date === localISODate()} onPress={() => setDate(localISODate())} />
          <Chip label="Yesterday" active={date === yesterday} onPress={() => setDate(yesterday)} />
        </View>

        <Text style={[s.label, { marginBottom: 0, marginTop: 6 }]}>Sets</Text>
        <Card style={{ gap: 10, padding: 12 }}>
          {rows.map((row, i) => {
            const q = row.exercise.trim().toLowerCase();
            const suggestions = focused === row.id && q ? names.filter((n) => n.toLowerCase().includes(q) && n.toLowerCase() !== q).slice(0, 4) : [];
            return (
              <View key={row.id} style={{ gap: 6 }}>
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                  <Text style={{ color: colors.dim, width: 18, fontWeight: '700' }}>{i + 1}</Text>
                  <TextInput style={[s.input, { flex: 1, minWidth: 0 }]} placeholder="Exercise" placeholderTextColor={colors.dim} value={row.exercise}
                    onFocus={() => setFocused(row.id)} onBlur={() => setTimeout(() => setFocused((f) => (f === row.id ? null : f)), 150)}
                    onChangeText={(t) => update(row.id, { exercise: t })} />
                  <TextInput style={[s.input, { width: 56, textAlign: 'center' }]} placeholder="reps" placeholderTextColor={colors.dim} value={row.reps} keyboardType="number-pad" onChangeText={(t) => update(row.id, { reps: t })} />
                  <TextInput style={[s.input, { width: 68, textAlign: 'center' }]} placeholder={settings.unit} placeholderTextColor={colors.dim} value={row.weight} keyboardType="decimal-pad" onChangeText={(t) => update(row.id, { weight: t })} />
                  <Pressable onPress={() => setRows((r) => (r.length > 1 ? r.filter((x) => x.id !== row.id) : [{ id: uid(), exercise: '', reps: '', weight: '' }]))} hitSlop={8} accessibilityLabel={`Remove set ${i + 1}`}>
                    <Ionicons name="close-circle" size={22} color={colors.dim} />
                  </Pressable>
                </View>
                {suggestions.length ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginLeft: 24 }}>
                    {suggestions.map((n) => <Chip key={n} label={n} onPress={() => { update(row.id, { exercise: n }); setFocused(null); }} />)}
                  </View>
                ) : null}
              </View>
            );
          })}
          <Button label="Add set" icon="add" variant="ghost" onPress={addSet} />
        </Card>

        <Field label="Notes" value={notes} onChangeText={setNotes} placeholder="How did it feel?" multiline style={{ marginTop: 4 }} />
        <Button label={existing ? 'Save changes' : 'Save workout'} onPress={save} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
