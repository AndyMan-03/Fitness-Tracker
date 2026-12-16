import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, Share, Text, View } from 'react-native';
import { Button, Card, CardHeader, Empty, Field, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { confirm, isWeb } from '@/lib/platform';
import { addFriend, cheer, leaderboard, loadCheers, loadFriends, removeFriend, type Cheer, type FriendStats } from '@/lib/social';
import { useStore } from '@/lib/store';
import { colors, mono } from '@/lib/theme';

const APP_URL = 'https://andyman-03.github.io/Fitness-Tracker/';
const MEDALS = [colors.orange, '#c7c7cc', '#c27c3e'];

export default function Friends() {
  const { session, guest } = useAuth();
  const { celebrate } = useStore();
  const me = session?.user.id;
  const [rows, setRows] = useState<FriendStats[] | null>(null);
  const [cheers, setCheers] = useState<Cheer[]>([]);
  const [code, setCode] = useState('');
  const [cheered, setCheered] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    if (!me) return;
    try {
      const [friends, received] = await Promise.all([loadFriends(), loadCheers(me)]);
      setRows(friends); setCheers(received); setError('');
    } catch {
      setError('Couldn’t load friends. Check your connection.');
    }
  }, [me]);
  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (guest || !me) {
    return (
      <Screen back title="Friends">
        <Card><Empty icon="people-outline" title="Sign in to add friends" text="Friends need an account so you can see each other’s weekly progress. Sign out of guest mode in Settings." /></Card>
      </Screen>
    );
  }

  const mine = rows?.find((r) => r.user_id === me);
  const board = leaderboard(rows ?? []);
  const names = new Map((rows ?? []).map((r) => [r.user_id, r.name]));

  const share = async () => {
    if (!mine) return;
    const message = `Add me on Fitness Tracker: my friend code is ${mine.code}. ${APP_URL}`;
    if (isWeb && navigator.share) await navigator.share({ text: message }).catch(() => {});
    else if (isWeb) { await navigator.clipboard?.writeText(message); celebrate('Copied'); }
    else Share.share({ message });
  };

  const add = async () => {
    if (!code.trim()) return;
    try {
      const name = await addFriend(code);
      setCode('');
      celebrate(`You and ${name || 'your friend'} are now friends`, true);
      reload();
    } catch (e) {
      celebrate((e as Error).message);
    }
  };

  const sendCheer = async (f: FriendStats) => {
    try {
      await cheer(me, f.user_id);
      setCheered((s) => new Set(s).add(f.user_id));
      celebrate(`Cheered ${f.name}`);
    } catch (e) {
      celebrate((e as Error).message);
    }
  };

  const unfriend = async (f: FriendStats) => {
    if (!(await confirm('Remove friend?', `You and ${f.name} will stop seeing each other’s progress.`, 'Remove'))) return;
    await removeFriend(f.user_id).catch((e) => celebrate((e as Error).message));
    reload();
  };

  return (
    <Screen back title="Friends" subtitle="Friends see your weekly workouts, minutes and streak. Nothing else.">
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}

      <Card style={{ padding: 0 }}>
        <CardHeader title="This Week’s Challenge" />
        <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
          <Text style={{ color: colors.muted, fontSize: 13, marginBottom: 4 }}>Most workouts Monday to Sunday wins. Ties go to most minutes.</Text>
          {board.map((f, i) => {
            const self = f.user_id === me;
            return (
              <Pressable key={f.user_id} onLongPress={self ? undefined : () => unfriend(f)} accessibilityLabel={`${i + 1}. ${f.name}, ${f.week_workouts} workouts`}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: i ? 1 : 0, borderTopColor: colors.line }}>
                <Text style={[{ width: 24, color: MEDALS[i] ?? colors.dim, fontSize: 18, fontWeight: '800', textAlign: 'center' }, mono]}>{i + 1}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: self ? colors.lime : colors.text, fontSize: 16, fontWeight: '600' }} numberOfLines={1}>{self ? `${f.name} (you)` : f.name}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13 }}>
                    {f.week_minutes} min{f.streak ? ` · ${f.streak}-day streak` : ''}
                  </Text>
                </View>
                <Text style={[{ color: colors.text, fontSize: 22, fontWeight: '700' }, mono]}>{f.week_workouts}</Text>
                {self ? <View style={{ width: 36 }} /> : (
                  <Pressable onPress={() => sendCheer(f)} disabled={cheered.has(f.user_id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Cheer ${f.name}`}
                    style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.panel2, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={cheered.has(f.user_id) ? 'heart' : 'heart-outline'} size={18} color={colors.move} />
                  </Pressable>
                )}
              </Pressable>
            );
          })}
          {rows && board.length < 2 ? <Text style={{ color: colors.muted, fontSize: 14, paddingVertical: 12 }}>Add a friend below to start competing.</Text> : null}
          {board.length > 1 ? <Text style={{ color: colors.dim, fontSize: 12, paddingVertical: 6 }}>Tap the heart to cheer someone on. Press and hold a friend to remove them.</Text> : null}
        </View>
      </Card>

      {cheers.length ? (
        <Card style={{ padding: 0 }}>
          <CardHeader title="Cheers" />
          <View style={{ padding: 16, paddingTop: 4, gap: 8 }}>
            {cheers.slice(0, 5).map((c) => (
              <Text key={c.id} style={{ color: colors.text, fontSize: 14 }}>
                <Ionicons name="heart" size={13} color={colors.move} /> {names.get(c.from_user) ?? 'A friend'} cheered you on · {new Date(c.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
              </Text>
            ))}
          </View>
        </Card>
      ) : null}

      <Card style={{ padding: 0 }}>
        <CardHeader title="Add Friends" />
        <View style={{ padding: 16, paddingTop: 8, gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 13 }}>Your friend code</Text>
              <Text style={[{ color: colors.lime, fontSize: 28, fontWeight: '800', letterSpacing: 2 }, mono]} selectable>{mine?.code ?? '…'}</Text>
            </View>
            <Button label="Share" icon="share-outline" variant="ghost" onPress={share} disabled={!mine} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
            <Field label="Friend's code" value={code} onChangeText={(v) => setCode(v.toUpperCase())} autoCapitalize="characters" autoCorrect={false}
              placeholder="ABCD1234" onSubmitEditing={add} style={{ flex: 1 }} />
            <Button label="Add" icon="person-add" onPress={add} />
          </View>
        </View>
      </Card>
    </Screen>
  );
}
