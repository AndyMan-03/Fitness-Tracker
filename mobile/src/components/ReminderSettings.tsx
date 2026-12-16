import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Button, Card, Chip, Field } from '@/components/ui';
import { isInstalled, installPlatform } from '@/lib/platform';
import { currentReminder, parseTime, pushSupported, removeReminder, saveReminder, testNotification, type Reminder } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function ReminderSettings({ userId }: { userId: string | null }) {
  const { celebrate } = useStore();
  const [saved, setSaved] = useState<Reminder | null>(null);
  const [time, setTime] = useState('18:00');
  const [days, setDays] = useState<number[]>(ALL_DAYS);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) return;
    currentReminder().then((r) => { if (r) { setSaved(r); setTime(r.remindAt); setDays(r.days); } }).catch(() => {});
  }, [userId]);

  const p = { color: colors.muted, fontSize: 14, lineHeight: 20 };
  if (!userId) return <Card><Text style={p}>Sign in to get workout reminders.</Text></Card>;
  if (installPlatform() !== 'other' && !isInstalled()) {
    return <Card><Text style={p}>On iPhone, reminders only work in the app added to your Home Screen. Add it, open it from the icon, then turn reminders on here.</Text></Card>;
  }
  if (!pushSupported()) return <Card><Text style={p}>This browser can’t show notifications.</Text></Card>;

  const save = async () => {
    const at = parseTime(time);
    if (!at) return celebrate('Enter a time like 18:00 or 6 pm.');
    if (!days.length) return celebrate('Pick at least one day.');
    setBusy(true);
    try {
      await saveReminder(userId, { remindAt: at, days });
      setSaved({ remindAt: at, days }); setTime(at);
      celebrate('Reminder set');
    } catch (e) {
      celebrate((e as Error).message || 'Couldn’t turn on reminders.');
    } finally {
      setBusy(false);
    }
  };

  const off = async () => {
    setBusy(true);
    await removeReminder().catch(() => {});
    setSaved(null); setBusy(false);
    celebrate('Reminders off');
  };

  const toggle = (d: number) => setDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));

  return (
    <Card style={{ gap: 12 }}>
      <Text style={p}>
        {saved ? `On at ${saved.remindAt}. ` : ''}A notification at your chosen time, skipped if you’ve already trained that day or it’s a rest day in your weekly plan. It can arrive up to a few minutes late.
      </Text>
      <Field label="Time" value={time} onChangeText={setTime} placeholder="18:00" autoCorrect={false} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {DAYS.map((d, i) => <Chip key={i} label={d} active={days.includes(i)} onPress={() => toggle(i)} />)}
      </View>
      <Button label={busy ? 'Saving…' : saved ? 'Update reminder' : 'Turn on reminders'} icon="notifications-outline" onPress={save} disabled={busy} />
      {saved ? (
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button label="Test" icon="megaphone-outline" variant="ghost" onPress={() => testNotification().catch(() => celebrate('Couldn’t show a notification.'))} style={{ flex: 1 }} />
          <Button label="Turn off" icon="notifications-off-outline" variant="ghost" onPress={off} disabled={busy} style={{ flex: 1 }} />
        </View>
      ) : null}
    </Card>
  );
}
