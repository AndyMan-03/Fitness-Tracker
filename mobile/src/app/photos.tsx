import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { Button, Card, CardHeader, Empty, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { deletePhoto, listPhotos, savePhoto, shrinkImage, type ProgressPhoto } from '@/lib/photos';
import { confirm, pickFile } from '@/lib/platform';
import { localISODate, parseDate } from '@/lib/stats';
import { uid, useStore } from '@/lib/store';
import { colors } from '@/lib/theme';

const longDate = (d: string) => parseDate(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

export default function Photos() {
  const { session } = useAuth();
  const { celebrate } = useStore();
  const owner = session?.user.id ?? 'guest';
  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [open, setOpen] = useState<ProgressPhoto | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => listPhotos(owner).then(setPhotos).catch(() => setPhotos([])), [owner]);
  useEffect(() => { reload(); }, [reload]);

  const urls = useMemo(() => new Map(photos.map((p) => [p.id, URL.createObjectURL(p.blob)])), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  const add = async () => {
    const file = await pickFile('image/*');
    if (!file) return;
    setBusy(true);
    try {
      await savePhoto({ id: uid(), owner, date: localISODate(), blob: await shrinkImage(file) });
      await reload();
      celebrate('Photo saved');
    } catch (e) {
      celebrate((e as Error).message || 'Could not save that photo.');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: ProgressPhoto) => {
    if (!(await confirm('Delete photo?', longDate(p.date), 'Delete'))) return;
    await deletePhoto(p.id);
    setOpen(null);
    reload();
  };

  const first = photos[photos.length - 1], latest = photos[0];

  return (
    <Screen back title="Progress photos" subtitle="Saved only on this device. They aren’t synced or included in backups.">
      <Button label={busy ? 'Saving…' : 'Add photo'} icon="camera-outline" onPress={add} disabled={busy} />

      {photos.length >= 2 ? (
        <Card style={{ padding: 0 }}>
          <CardHeader title="First vs latest" />
          <View style={{ flexDirection: 'row', gap: 8, padding: 12 }}>
            {[first, latest].map((p) => (
              <Pressable key={p.id} onPress={() => setOpen(p)} style={{ flex: 1, gap: 6 }} accessibilityRole="button" accessibilityLabel={`Photo from ${longDate(p.date)}`}>
                <Image source={{ uri: urls.get(p.id) }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 12, backgroundColor: colors.panel2 }} resizeMode="cover" />
                <Text style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>{longDate(p.date)}</Text>
              </Pressable>
            ))}
          </View>
        </Card>
      ) : null}

      {photos.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {photos.map((p) => (
            <Pressable key={p.id} onPress={() => setOpen(p)} style={{ width: '32%' }} accessibilityRole="button" accessibilityLabel={`Photo from ${longDate(p.date)}`}>
              <Image source={{ uri: urls.get(p.id) }} style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: 10, backgroundColor: colors.panel2 }} resizeMode="cover" />
              <Text style={{ color: colors.dim, fontSize: 11, marginTop: 3 }}>{longDate(p.date)}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Card><Empty icon="images-outline" title="No photos yet" text="Take one every few weeks in the same spot and light to see your progress." /></Card>
      )}

      <Modal visible={!!open} transparent animationType="fade" onRequestClose={() => setOpen(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)', padding: 16, justifyContent: 'center', gap: 12 }}>
          {open ? (
            <>
              <Image source={{ uri: urls.get(open.id) }} style={{ width: '100%', flex: 1, maxHeight: '80%' }} resizeMode="contain" />
              <Text style={{ color: colors.text, textAlign: 'center', fontSize: 16, fontWeight: '600' }}>{longDate(open.date)}</Text>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Button label="Close" icon="close" variant="ghost" onPress={() => setOpen(null)} style={{ flex: 1 }} />
                <Pressable onPress={() => remove(open)} accessibilityRole="button" accessibilityLabel="Delete photo"
                  style={{ width: 52, borderRadius: 14, backgroundColor: colors.panel2, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="trash-outline" size={20} color={colors.danger} />
                </Pressable>
              </View>
            </>
          ) : null}
        </View>
      </Modal>
    </Screen>
  );
}
