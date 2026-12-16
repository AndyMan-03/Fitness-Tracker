import Ionicons from '@expo/vector-icons/Ionicons';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Chip, s } from '@/components/ui';
import { beep, confirm, tap, unlockAudio } from '@/lib/platform';
import { uid, useStore, type LiveSet } from '@/lib/store';
import { localISODate, validateWorkout } from '@/lib/stats';
import { EXERCISES, exerciseByName, isTimed } from '@/lib/library';
import { colors, mono } from '@/lib/theme';
import { progressionTip } from '@/lib/training';

const REST_OPTIONS = [0, 60, 90, 120, 180];

function clock(totalSeconds: number) {
  const t = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
}

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function LiveWorkout() {
  const { live, setLive, settings, updateSettings, saveWorkout, workouts } = useStore();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  const lastBeep = useRef<number | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (live) return;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [live]);

  const restLeft = live?.restEndsAt ? Math.ceil((live.restEndsAt - now) / 1000) : null;
  useEffect(() => {
    if (restLeft === null || restLeft === lastBeep.current) return;
    if (restLeft <= 3 && restLeft >= 1) { beep(false); tap('light'); }
    if (restLeft === 0) { beep(true); tap('warning'); }
    lastBeep.current = restLeft;
  }, [restLeft]);

  const names = useMemo(() => [...new Set([...workouts.flatMap((w) => w.sets.map((x) => x.exercise.trim())), ...EXERCISES.map((e) => e.name)])], [workouts]);
  const [focused, setFocused] = useState<string | null>(null);

  if (!live) return null;
  const done = live.sets.filter((x) => x.done).length;

  const patchSet = (id: string, patch: Partial<LiveSet>) =>
    setLive((l) => l && { ...l, sets: l.sets.map((x) => (x.id === id ? { ...x, ...patch } : x)) });

  const toggle = (set: LiveSet) => {
    unlockAudio();
    const nowDone = !set.done;
    const rest = settings.restDefault ? set.rest ?? settings.restDefault : 0;
    tap(nowDone ? 'success' : 'light');
    setLive((l) => l && {
      ...l,
      sets: l.sets.map((x) => (x.id === set.id ? { ...x, done: nowDone } : x)),
      ...(nowDone && rest ? { restEndsAt: Date.now() + rest * 1000, restTotal: rest } : {}),
    });
  };

  const adjustRest = (delta: number | 'skip') =>
    setLive((l) => {
      if (!l?.restEndsAt) return l;
      if (delta === 'skip') return { ...l, restEndsAt: null };
      return { ...l, restEndsAt: Math.max(Date.now(), l.restEndsAt + delta * 1000), restTotal: Math.max(1, l.restTotal + delta) };
    });

  const addSet = (blank: boolean) =>
    setLive((l) => {
      if (!l) return l;
      const last = l.sets[l.sets.length - 1];
      const next: LiveSet = blank || !last
        ? { id: uid(), exercise: '', reps: '', weight: '', done: false }
        : { ...last, id: uid(), done: false };
      return { ...l, sets: [...l.sets, next] };
    });

  const finish = async () => {
    const chosen = done ? live.sets.filter((x) => x.done) : live.sets;
    const result = validateWorkout({ title: live.title || 'Workout', performedOn: localISODate(new Date(live.startedAt)), duration: Math.max(1, Math.round((Date.now() - live.startedAt) / 60000)), sets: chosen });
    if ('error' in result) return confirm('Can’t save yet', result.error);
    if (!result.value.sets.length && !(await confirm('No sets', 'Save this workout without any sets?', 'Save'))) return;
    saveWorkout({ ...result.value, notes: '' });
    setLive(null);
  };

  const discard = async () => {
    if (await confirm('Discard workout?', 'This workout will not be saved.', 'Discard')) setLive(null);
  };

  const restPct = restLeft !== null && live.restTotal ? Math.max(0, Math.min(1, restLeft / live.restTotal)) : 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeepAwake />
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: colors.line, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} hitSlop={12} accessibilityRole="button" accessibilityLabel="Minimize workout">
            <Ionicons name="chevron-down" size={26} color={colors.muted} />
          </Pressable>
          <TextInput value={live.title} onChangeText={(t) => setLive((l) => l && { ...l, title: t })} placeholder="Workout name" placeholderTextColor={colors.dim}
            style={{ flex: 1, color: colors.text, fontSize: 20, fontWeight: '800' }} />
          <Pressable onPress={discard} hitSlop={12} accessibilityRole="button" accessibilityLabel="Discard workout">
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.lime, fontSize: 44, fontWeight: '800', ...mono }}>{clock((now - live.startedAt) / 1000)}</Text>
          <Text style={{ color: colors.muted, fontSize: 14, marginBottom: 8 }}>{done}/{live.sets.length} sets</Text>
        </View>
        <View style={{ height: 4, backgroundColor: colors.line, borderRadius: 2, overflow: 'hidden' }}>
          <View style={{ height: '100%', width: `${live.sets.length ? (done / live.sets.length) * 100 : 0}%`, backgroundColor: colors.lime }} />
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 200, maxWidth: 640, width: '100%', alignSelf: 'center' }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: 8, padding: 12 }}>
          {live.sets.map((set, i) => {
            const q = set.exercise.trim().toLowerCase();
            const suggestions = focused === set.id && q ? names.filter((n) => n.toLowerCase().includes(q) && n.toLowerCase() !== q).slice(0, 4) : [];
            const newExercise = i === 0 || live.sets[i - 1].exercise.trim().toLowerCase() !== q;
            const info = newExercise ? exerciseByName(set.exercise) : undefined;
            const tip = newExercise ? progressionTip(workouts, set.exercise, set.target, settings.unit) : null;
            const sameExercise = live.sets.filter((x) => x.exercise.trim().toLowerCase() === q && !x.done);
            const useTip = () => tip && setLive((l) => l && { ...l, sets: l.sets.map((x) => (sameExercise.some((y) => y.id === x.id) ? { ...x, weight: String(tip.to) } : x)) });
            const tipUsed = tip && sameExercise.every((x) => Number(x.weight) >= tip.to);
            return (
              <View key={set.id} style={{ gap: 6, marginTop: newExercise && i ? 8 : 0 }}>
                {newExercise && (set.target || info) ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{set.exercise}</Text>
                      {set.target ? (
                        <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                          Goal {set.target}{isTimed(set.target) ? '' : ' reps'}{set.rest ? ` · ${set.rest}s rest` : ''}
                        </Text>
                      ) : null}
                    </View>
                    {Number(set.weight) > 0 && /barbell/i.test(info?.equipment ?? set.exercise) ? (
                      <Pressable onPress={() => router.push(`/plates?weight=${set.weight}`)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Plates for ${set.weight} ${settings.unit}`}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="disc-outline" size={15} color={colors.blue} />
                        <Text style={{ color: colors.blue, fontSize: 12, fontWeight: '700' }}>Plates</Text>
                      </Pressable>
                    ) : null}
                    {info ? (
                      <Pressable onPress={() => router.push(`/exercise/${info.id}`)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`How to do ${info.name}`}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="information-circle-outline" size={16} color={colors.lime} />
                        <Text style={{ color: colors.lime, fontSize: 12, fontWeight: '700' }}>How to</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null}
                {tip && !tipUsed ? (
                  <Pressable onPress={useTip} accessibilityRole="button" accessibilityLabel={`Use ${tip.to} ${settings.unit}`}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.limeBg, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 10 }}>
                    <Ionicons name="trending-up" size={16} color={colors.lime} />
                    <Text style={{ flex: 1, color: colors.text, fontSize: 13 }}>
                      You hit every rep at {tip.from} {settings.unit} last time. Try {tip.to} {settings.unit}.
                    </Text>
                    <Text style={{ color: colors.lime, fontSize: 13, fontWeight: '800' }}>Use</Text>
                  </Pressable>
                ) : null}
                <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', opacity: set.done ? 0.6 : 1 }}>
                  <TextInput style={[s.input, { flex: 1, minWidth: 0, paddingVertical: 10 }]} placeholder="Exercise" placeholderTextColor={colors.dim} value={set.exercise}
                    onFocus={() => setFocused(set.id)} onBlur={() => setTimeout(() => setFocused((f) => (f === set.id ? null : f)), 150)}
                    onChangeText={(t) => patchSet(set.id, { exercise: t })} />
                  <TextInput style={[s.input, { width: 54, textAlign: 'center', paddingVertical: 10 }]} placeholder={set.target && isTimed(set.target) ? 'sec' : 'reps'} placeholderTextColor={colors.dim} value={set.reps} keyboardType="number-pad" onChangeText={(t) => patchSet(set.id, { reps: t })} />
                  <TextInput style={[s.input, { width: 64, textAlign: 'center', paddingVertical: 10 }]} placeholder={settings.unit} placeholderTextColor={colors.dim} value={set.weight} keyboardType="decimal-pad" onChangeText={(t) => patchSet(set.id, { weight: t })} />
                  <Pressable onPress={() => toggle(set)} accessibilityRole="checkbox" accessibilityState={{ checked: set.done }} accessibilityLabel={`Set ${i + 1} done`}
                    style={{ width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: set.done ? colors.lime : colors.panel2, borderWidth: 1, borderColor: set.done ? colors.lime : colors.line }}>
                    <Ionicons name="checkmark" size={22} color={set.done ? colors.bg : colors.dim} />
                  </Pressable>
                </View>
                {suggestions.length ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {suggestions.map((n) => <Chip key={n} label={n} onPress={() => { patchSet(set.id, { exercise: n }); setFocused(null); }} />)}
                  </View>
                ) : null}
              </View>
            );
          })}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Button label="Add set" icon="add" variant="ghost" onPress={() => addSet(false)} style={{ flex: 1 }} />
            <Button label="New exercise" icon="add-circle-outline" variant="ghost" onPress={() => addSet(true)} style={{ flex: 1 }} />
          </View>
        </Card>

        <Text style={[s.label, { marginBottom: 0 }]}>Rest timer</Text>
        {live.sets.some((x) => x.rest) ? <Text style={{ color: colors.dim, fontSize: 12, marginTop: -6 }}>Library workouts use each exercise’s own rest time. Off turns rest off.</Text> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {REST_OPTIONS.map((sec) => (
            <Chip key={sec} label={sec ? `${sec / 60 >= 1 && sec % 60 === 0 ? `${sec / 60} min` : `${sec}s`}` : 'Off'} active={settings.restDefault === sec} onPress={() => updateSettings({ restDefault: sec })} />
          ))}
        </View>
      </ScrollView>

      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingBottom: insets.bottom + 12, paddingTop: 12, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line, gap: 10 }}>
        {restLeft !== null ? (
          <View style={{ backgroundColor: colors.panel, borderRadius: 16, borderWidth: 1, borderColor: restLeft <= 0 ? colors.lime : colors.line, padding: 12, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name="timer-outline" size={22} color={colors.lime} />
              <Text style={{ flex: 1, color: colors.text, fontSize: restLeft > 0 ? 26 : 17, fontWeight: '800', ...mono }}>
                {restLeft > 0 ? clock(restLeft) : 'Rest over — next set!'}
              </Text>
              {restLeft > 0 ? (
                <>
                  <Chip label="−15" onPress={() => adjustRest(-15)} />
                  <Chip label="+15" onPress={() => adjustRest(15)} />
                </>
              ) : null}
              <Chip label={restLeft > 0 ? 'Skip' : 'Done'} onPress={() => adjustRest('skip')} />
            </View>
            <View style={{ height: 4, backgroundColor: colors.line, borderRadius: 2, overflow: 'hidden' }}>
              <View style={{ height: '100%', width: `${restPct * 100}%`, backgroundColor: colors.lime }} />
            </View>
          </View>
        ) : null}
        <Button label="Finish workout" icon="flag" onPress={finish} style={{ paddingVertical: 16 }} />
      </View>
    </View>
  );
}
