import { router } from 'expo-router';
import { useState } from 'react';
import { Text, View } from 'react-native';
import { InstallPrompt } from '@/components/InstallPrompt';
import { Button, Card, Chip, Screen, SectionTitle } from '@/components/ui';
import { ReminderSettings } from '@/components/ReminderSettings';
import { useAuth } from '@/lib/auth';
import { importHealthExport } from '@/lib/health';
import { confirm, isWeb, pickFile, shareOrDownload } from '@/lib/platform';
import { LIVE_KEY, useStore } from '@/lib/store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { localISODate } from '@/lib/stats';
import { colors } from '@/lib/theme';

const p = { color: colors.muted, fontSize: 14, lineHeight: 21 } as const;
const step = { color: colors.text, fontSize: 14, lineHeight: 22 } as const;

export default function Settings() {
  const { workouts, settings, profile, customPlans, schedule, updateSettings, importWorkouts, removeHealthWorkouts, restoreBackup, celebrate, syncState, pendingCount, live } = useStore();
  const { session, name, signOut, guest, endGuest } = useAuth();
  const syncText = syncState === 'synced' ? 'All workouts saved to your account.'
    : syncState === 'syncing' ? 'Syncing…'
    : `Offline${pendingCount ? ` · ${pendingCount} ${pendingCount === 1 ? 'change' : 'changes'} will sync when you're back online` : ''}.`;

  const logOut = async () => {
    const warning = pendingCount ? `${pendingCount} unsynced ${pendingCount === 1 ? 'change' : 'changes'} will stay on this phone until you sign in again.` : 'Your workouts stay saved in your account.';
    if (!(await confirm('Sign out?', `${live ? 'Your workout in progress will be discarded. ' : ''}${warning}`, 'Sign out'))) return;
    await AsyncStorage.removeItem(LIVE_KEY);
    await signOut();
  };
  const [progress, setProgress] = useState<number | null>(null);
  const healthCount = workouts.filter((w) => w.source === 'health').length;

  const importHealth = async () => {
    const file = await pickFile('.zip,.xml,application/zip,text/xml');
    if (!file) return;
    setProgress(0);
    try {
      const found = await importHealthExport(file, (f) => setProgress(f));
      const added = importWorkouts(found);
      celebrate(found.length ? `Imported ${added} new ${added === 1 ? 'workout' : 'workouts'} from Apple Health${found.length > added ? ` (${found.length - added} already here)` : ''}` : 'No workouts found in that export.');
    } catch (e) {
      celebrate((e as Error).message || 'Could not read that file.');
    } finally {
      setProgress(null);
    }
  };

  const backup = () => shareOrDownload(`repwise-backup-${localISODate()}.json`, JSON.stringify({ app: 'repwise', version: 1, workouts, settings, profile, plans: { items: customPlans, updatedAt: '' }, schedule }, null, 1), 'application/json');

  const restore = async () => {
    const file = await pickFile('.json,application/json');
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!(await confirm('Restore backup?', 'This replaces every workout in your account with the ones in the backup.', 'Restore'))) return;
      const n = restoreBackup(data);
      celebrate(`Restored ${n} workouts.`);
    } catch (e) {
      celebrate((e as Error).message || 'That file is not a Fitness Tracker backup.');
    }
  };

  return (
    <Screen back title="Settings">
      <SectionTitle>Account</SectionTitle>
      {guest ? (
        <Card style={{ gap: 10 }}>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>Guest</Text>
          <Text style={p}>Your workouts are saved only on this phone. Create an account to back them up and use them on other devices. They move into your account the first time you sign in.</Text>
          <Button label="Create account or sign in" icon="person-add-outline" onPress={endGuest} />
        </Card>
      ) : (
      <Card style={{ gap: 10 }}>
        <View>
          <Text style={{ color: colors.text, fontSize: 17, fontWeight: '700' }}>{name}</Text>
          <Text style={p}>{session?.user.email}</Text>
        </View>
        <Text style={{ color: syncState === 'offline' ? colors.muted : colors.lime, fontSize: 13 }}>{syncText}</Text>
        <Button label="Sign out" icon="log-out-outline" variant="ghost" onPress={logOut} />
      </Card>
      )}

      <InstallPrompt />

      <SectionTitle>Profile</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Text style={p}>Your height, age, weight log and measurements. They show on Home{guest ? '' : ' and sync with your account'}.</Text>
        <Button label="Edit profile" icon="person-outline" variant="ghost" onPress={() => router.push('/profile')} />
        <Button label="Progress photos" icon="images-outline" variant="ghost" onPress={() => router.push('/photos')} />
      </Card>

      <SectionTitle>Reminders</SectionTitle>
      <ReminderSettings userId={guest ? null : session?.user.id ?? null} />

      <SectionTitle>Tools</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Button label="Friends" icon="people-outline" variant="ghost" onPress={() => router.push('/friends')} />
        <Button label="Weekly plan" icon="calendar-outline" variant="ghost" onPress={() => router.push('/planner')} />
        <Button label="Plate calculator" icon="disc-outline" variant="ghost" onPress={() => router.push('/plates')} />
      </Card>

      <SectionTitle>Apple Health</SectionTitle>
      <Card style={{ gap: 12 }}>
        <Text style={p}>Bring in workouts from your Apple Watch and other apps. Run it again any time — workouts already imported are skipped.</Text>
        <View style={{ gap: 4 }}>
          <Text style={step}>1. Open the Health app and tap your picture (top right).</Text>
          <Text style={step}>2. Tap Export All Health Data, then Export.</Text>
          <Text style={step}>3. Choose Save to Files.</Text>
          <Text style={step}>4. Come back here, tap Import and pick export.zip.</Text>
        </View>
        {isWeb ? (
          <Button label={progress === null ? 'Import Apple Health export' : `Reading… ${Math.round(progress * 100)}%`} icon="heart" onPress={importHealth} disabled={progress !== null} />
        ) : (
          <Text style={p}>Import is available in the web version.</Text>
        )}
        <Text style={{ color: colors.dim, fontSize: 12 }}>
          {healthCount} imported {healthCount === 1 ? 'workout' : 'workouts'}
          {settings.lastHealthImport ? ` · last import ${new Date(settings.lastHealthImport).toLocaleDateString()}` : ''}
        </Text>
        {healthCount ? (
          <Button label="Remove imported workouts" variant="danger" icon="trash-outline"
            onPress={async () => (await confirm('Remove imports?', `Delete the ${healthCount} workouts imported from Apple Health? Workouts you logged in Fitness Tracker stay.`, 'Remove')) && removeHealthWorkouts()} />
        ) : null}
      </Card>

      <SectionTitle>Units</SectionTitle>
      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Chip label="Pounds (lb)" active={settings.unit === 'lb'} onPress={() => updateSettings({ unit: 'lb' })} />
          <Chip label="Kilograms (kg)" active={settings.unit === 'kg'} onPress={() => updateSettings({ unit: 'kg' })} />
        </View>
        <Text style={{ color: colors.dim, fontSize: 12 }}>Only changes the label. Numbers are not converted.</Text>
      </Card>

      <SectionTitle>Backup</SectionTitle>
      <Card style={{ gap: 10 }}>
        <Text style={p}>Your workouts are saved to your account. You can also save a copy to Files or iCloud Drive.</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button label="Save backup" icon="download-outline" variant="ghost" onPress={backup} style={{ flex: 1 }} />
          <Button label="Restore" icon="cloud-upload-outline" variant="ghost" onPress={restore} style={{ flex: 1 }} />
        </View>
      </Card>

      <Text style={{ color: colors.dim, fontSize: 12, textAlign: 'center', marginTop: 8 }}>Fitness Tracker · {workouts.length} workouts</Text>
    </Screen>
  );
}
