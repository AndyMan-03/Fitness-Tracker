import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, mono } from '@/lib/theme';
import { parseDate, setSummary, type PR, type Workout } from '@/lib/stats';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export function Screen({ title, eyebrow, subtitle, right, back, children }: { title: string; eyebrow?: string; subtitle?: string; right?: ReactNode; back?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.screenContent, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 40 }]} keyboardShouldPersistTaps="handled">
      {back ? (
        <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Back" style={{ flexDirection: 'row', alignItems: 'center', marginLeft: -6 }}>
          <Ionicons name="chevron-back" size={24} color={colors.lime} />
          <Text style={{ color: colors.lime, fontSize: 16, fontWeight: '600' }}>Back</Text>
        </Pressable>
      ) : null}
      <View style={s.header}>
        <View style={{ flex: 1 }}>
          {eyebrow ? <Text style={s.eyebrow}>{eyebrow}</Text> : null}
          <Text style={s.title}>{title}</Text>
          {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
      {children}
    </ScrollView>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** Apple-style card heading with a hairline under it; put it first inside a `Card` with `padding: 0`. */
export function CardHeader({ title, right, onPress }: { title: string; right?: ReactNode; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={s.cardHeader} accessibilityRole={onPress ? 'button' : undefined}>
      <Text style={s.cardHeaderText}>{title}</Text>
      {right}
      {onPress ? <Ionicons name="chevron-forward" size={18} color={colors.lime} /> : null}
    </Pressable>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.sectionRow}>
      <Text style={s.section}>{children}</Text>
      {right}
    </View>
  );
}

export function Button({ label, icon, onPress, variant = 'primary', style, disabled }: {
  label: string; icon?: IconName; onPress: () => void; variant?: 'primary' | 'ghost' | 'danger' | 'quiet'; style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const fg = variant === 'primary' ? colors.bg : variant === 'danger' ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, s[variant], pressed && { opacity: 0.75 }, disabled && { opacity: 0.4 }, style]}
    >
      {icon ? <Ionicons name={icon} size={18} color={fg} /> : null}
      <Text style={[s.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && s.chipActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text style={[s.chipText, active && { color: colors.bg }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={style}>
      {label ? <Text style={s.label}>{label}</Text> : null}
      <TextInput placeholderTextColor={colors.dim} style={s.input} {...props} />
    </View>
  );
}

export function Stat({ label, value, unit, foot }: { label: string; value: string | number; unit?: string; foot?: string }) {
  return (
    <Card style={s.stat}>
      <Text style={s.statLabel}>{label}</Text>
      <Text style={s.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {unit ? <Text style={s.statUnit}> {unit}</Text> : null}
      </Text>
      {foot ? <Text style={s.statFoot} numberOfLines={2}>{foot}</Text> : null}
    </Card>
  );
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={30} color={colors.lime} />
      <Text style={s.emptyTitle}>{title}</Text>
      <Text style={s.emptyText}>{text}</Text>
    </View>
  );
}

function workoutIcon(w: Workout): IconName {
  const t = w.title.toLowerCase();
  if (/run|walk|hik/.test(t)) return 'walk';
  if (/cycl|bike/.test(t)) return 'bicycle';
  if (/swim/.test(t)) return 'water';
  if (/yoga|stretch|mobility|core|pilates/.test(t)) return 'body';
  if (w.source === 'health' && !/strength/.test(t)) return 'heart';
  return 'barbell';
}

export function WorkoutRow({ workout, prs, onRepeat, onEdit, onDelete }: {
  workout: Workout; prs?: PR[]; onRepeat?: () => void; onEdit?: () => void; onDelete?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const date = parseDate(workout.performedOn).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <View style={s.rowWrap}>
      <Pressable style={s.row} onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityLabel={`${workout.title}, ${date}`}>
        <View style={s.rowIcon}>
          <Ionicons name={workoutIcon(workout)} size={18} color={colors.lime} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={s.rowTitle} numberOfLines={1}>{workout.title}</Text>
            {prs ? <Text style={s.pr}>PR{prs.length > 1 ? ` ×${prs.length}` : ''}</Text> : null}
            {workout.source === 'health' ? <Ionicons name="heart" size={12} color={colors.danger} /> : null}
          </View>
          <Text style={s.rowSub} numberOfLines={1}>{setSummary(workout)}</Text>
          {workout.notes ? <Text style={s.rowNotes} numberOfLines={open ? undefined : 1}>{workout.notes}</Text> : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text style={s.rowDate}>{date}</Text>
          <Text style={s.rowSub}>{workout.duration ? `${workout.duration} min` : 'Session'}</Text>
        </View>
      </Pressable>
      {open && (onRepeat || onEdit || onDelete) ? (
        <View style={s.rowActions}>
          {onRepeat ? <Button label="Repeat" icon="repeat" variant="ghost" onPress={onRepeat} style={{ flex: 1 }} /> : null}
          {onEdit ? <Button label="Edit" icon="create-outline" variant="ghost" onPress={onEdit} style={{ flex: 1 }} /> : null}
          {onDelete ? <Button label="Delete" icon="trash-outline" variant="danger" onPress={onDelete} style={{ flex: 1 }} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  screenContent: { paddingHorizontal: 16, paddingBottom: 40, gap: 14, maxWidth: 640, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  eyebrow: { color: colors.muted, fontSize: 13, fontWeight: '600', letterSpacing: 0.4, marginBottom: 2 },
  title: { color: colors.text, fontSize: 34, fontWeight: '800', letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 14, marginTop: 4, lineHeight: 20 },
  card: { backgroundColor: colors.panel, borderRadius: 20, borderWidth: 1, borderColor: 'transparent', padding: 16 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  cardHeaderText: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  section: { color: colors.text, fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 13, paddingHorizontal: 16, borderRadius: 14 },
  primary: { backgroundColor: colors.lime },
  ghost: { backgroundColor: colors.panel2 },
  quiet: { backgroundColor: 'transparent' },
  danger: { backgroundColor: '#2c1514' },
  buttonText: { fontSize: 15, fontWeight: '700' },
  chip: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.panel },
  chipActive: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  label: { color: colors.muted, fontSize: 12, fontWeight: '700', letterSpacing: 0.6, marginBottom: 6, textTransform: 'uppercase' },
  input: { backgroundColor: colors.panel2, borderWidth: 1, borderColor: colors.panel2, borderRadius: 12, color: colors.text, fontSize: 16, paddingHorizontal: 12, paddingVertical: 11 },
  stat: { flex: 1, padding: 12, gap: 4 },
  statLabel: { color: colors.muted, fontSize: 11, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase' },
  statValue: { color: colors.text, fontSize: 28, fontWeight: '700', ...mono },
  statUnit: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  statFoot: { color: colors.dim, fontSize: 11 },
  empty: { alignItems: 'center', padding: 28, gap: 6 },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: '700', marginTop: 6 },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  rowWrap: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, backgroundColor: colors.limeBg, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { color: colors.text, fontSize: 15, fontWeight: '700', flexShrink: 1 },
  rowSub: { color: colors.muted, fontSize: 12 },
  rowNotes: { color: colors.dim, fontSize: 12, fontStyle: 'italic' },
  rowDate: { color: colors.text, fontSize: 13, fontWeight: '600' },
  rowActions: { flexDirection: 'row', gap: 8, paddingBottom: 12 },
  pr: { color: colors.bg, backgroundColor: colors.orange, fontSize: 10, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
});
