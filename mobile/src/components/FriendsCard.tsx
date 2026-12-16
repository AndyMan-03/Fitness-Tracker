import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Text, View } from 'react-native';
import { Card, CardHeader } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { leaderboard, loadFriends, type FriendStats } from '@/lib/social';
import { colors, mono } from '@/lib/theme';

/** Home card: top of this week's friends challenge. Hidden for guests. */
export function FriendsCard() {
  const { session, guest } = useAuth();
  const me = session?.user.id;
  const [rows, setRows] = useState<FriendStats[]>([]);
  useFocusEffect(useCallback(() => { if (me) loadFriends().then(setRows).catch(() => {}); }, [me]));
  if (guest || !me) return null;

  const board = leaderboard(rows);
  const open = () => router.push('/friends');
  return (
    <Card style={{ padding: 0 }}>
      <CardHeader title="Friends" onPress={open} />
      <View style={{ padding: 16, paddingTop: 8, gap: 8 }}>
        {board.length < 2 ? (
          <Text style={{ color: colors.muted, fontSize: 14, lineHeight: 20 }}>Add friends with a code and see who trains the most each week.</Text>
        ) : board.slice(0, 3).map((f, i) => (
          <View key={f.user_id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[{ width: 18, color: colors.dim, fontWeight: '800' }, mono]}>{i + 1}</Text>
            <Text style={{ flex: 1, color: f.user_id === me ? colors.lime : colors.text, fontSize: 15, fontWeight: '600' }} numberOfLines={1}>{f.user_id === me ? 'You' : f.name}</Text>
            <Text style={[{ color: colors.text, fontWeight: '700' }, mono]}>{f.week_workouts}</Text>
            <Text style={{ color: colors.muted, fontSize: 12, width: 64 }}>workout{f.week_workouts === 1 ? '' : 's'}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
