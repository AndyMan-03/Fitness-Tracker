import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Image, Pressable, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { IconName } from '@/components/ui';
import { equipmentSummary, exerciseById, pretty, type LibraryExercise, type LibraryPlan } from '@/lib/library';
import { colors } from '@/lib/theme';
import { PHOTO_IDS } from '@/data/photos';

const BASE = process.env.EXPO_BASE_URL ?? '';
/** URL of an exercise photo: frame 0 is the start position, 1 the finish. */
export const photoUri = (id: string, frame: 0 | 1 = 1) => `${BASE}/library/photos/${id}-${frame}.jpg`;
const CARD_W = 640, CARD_H = 420;
// The part of each exercise card that holds the figure (drops the baked-in caption).
const CROP = { x: 170, y: 40, w: 300, h: 256 };

const PHOTO_ASPECT = 850 / 569;

export function ExerciseArt({ id, image, label, width, style }: { id: string; image: string; label: string; width?: number; style?: StyleProp<ViewStyle> }) {
  const photo = (frame: number) => ({ uri: `${BASE}/library/photos/${id}-${frame}.jpg` });
  if (PHOTO_IDS.has(id)) {
    if (!width) {
      return (
        <View style={[{ flexDirection: 'row', gap: 8 }, style]}>
          {[0, 1].map((frame) => (
            <View key={frame} style={{ flex: 1, gap: 6 }}>
              <Image source={photo(frame)} accessibilityLabel={`${label}, ${frame ? 'finish' : 'start'}`} resizeMode="cover"
                style={{ width: '100%', aspectRatio: PHOTO_ASPECT, borderRadius: 14, backgroundColor: colors.panel2 }} />
              <Text style={{ color: colors.dim, fontSize: 12, fontWeight: '600', textAlign: 'center' }}>{frame ? 'Finish' : 'Start'}</Text>
            </View>
          ))}
        </View>
      );
    }
    return (
      <Image source={photo(1)} accessibilityLabel={label} resizeMode="cover"
        style={[{ width, height: CROP.h * (width / CROP.w), borderRadius: 12, backgroundColor: colors.panel2 }, style as object]} />
    );
  }
  const source = { uri: `${BASE}/${image}` };
  if (!width) {
    return <Image source={source} accessibilityLabel={label} style={[{ width: '100%', aspectRatio: CARD_W / CARD_H, borderRadius: 18 }, style as object]} />;
  }
  const scale = width / CROP.w;
  return (
    <View style={[{ width, height: CROP.h * scale, overflow: 'hidden', borderRadius: 12, backgroundColor: colors.panel2 }, style]}>
      <Image source={source} accessibilityLabel={label} style={{ width: CARD_W * scale, height: CARD_H * scale, marginLeft: -CROP.x * scale, marginTop: -CROP.y * scale }} />
    </View>
  );
}

const FOCUS_ICONS: Record<string, IconName> = {
  full_body: 'body', upper_body: 'barbell', lower_body: 'walk', core: 'fitness', cardio: 'heart', mobility: 'leaf',
};
export const focusIcon = (focus: string): IconName => FOCUS_ICONS[focus] ?? 'barbell';

export function PlanCard({ plan, timesDone }: { plan: LibraryPlan; timesDone?: number }) {
  const first = exerciseById(plan.blocks[0]?.exerciseId ?? '');
  return (
    <Pressable onPress={() => router.push(`/plan/${plan.id}`)} accessibilityRole="button" accessibilityLabel={plan.name}
      style={({ pressed }) => [card, pressed && { opacity: 0.8 }]}>
      {first ? <ExerciseArt id={first.id} image={first.image} label={first.name} width={96} /> : null}
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={title} numberOfLines={1}>{plan.name}</Text>
        <Text style={sub}>{pretty(plan.level)} · {plan.minutes} min · {plan.blocks.length} exercises</Text>
        {plan.program ? <Text style={[sub, { color: colors.lime }]} numberOfLines={1}>{plan.program}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name={focusIcon(plan.focus)} size={12} color={colors.lime} />
          <Text style={[sub, { color: colors.dim }]} numberOfLines={1}>{pretty(plan.focus)} · {equipmentSummary(plan.equipment)}</Text>
        </View>
        {timesDone ? <Text style={[sub, { color: colors.lime, fontWeight: '700' }]}>Done {timesDone}×</Text> : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.dim} />
    </Pressable>
  );
}

export function ExerciseCard({ exercise }: { exercise: LibraryExercise }) {
  return (
    <Pressable onPress={() => router.push(`/exercise/${exercise.id}`)} accessibilityRole="button" accessibilityLabel={exercise.name}
      style={({ pressed }) => [card, pressed && { opacity: 0.8 }]}>
      <ExerciseArt id={exercise.id} image={exercise.image} label={exercise.name} width={80} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={title} numberOfLines={1}>{exercise.name}</Text>
        <Text style={sub} numberOfLines={1}>{exercise.muscles.map(pretty).join(' · ')}</Text>
        <Text style={[sub, { color: colors.dim }]} numberOfLines={1}>{pretty(exercise.equipment)} · {pretty(exercise.difficulty)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.dim} />
    </Pressable>
  );
}

export function Pill({ label, icon }: { label: string; icon?: IconName }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999, backgroundColor: colors.panel }}>
      {icon ? <Ionicons name={icon} size={13} color={colors.lime} /> : null}
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

const card = { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 10, borderRadius: 20, backgroundColor: colors.panel } as const;
const title = { color: colors.text, fontSize: 15, fontWeight: '700' } as const;
const sub = { color: colors.muted, fontSize: 12 } as const;
