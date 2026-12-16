import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Polygon, Stop, Text as SvgText } from 'react-native-svg';
import { colors } from '@/lib/theme';
import { compact, DAY, localISODate, parseDate, type DayTotal, type Workout } from '@/lib/stats';

/** Apple Fitness-style concentric rings, outermost first. `pct` is 0–1 (or more, which shows a full ring). */
export function ActivityRings({ rings, size = 150 }: { rings: { pct: number; color: string }[]; size?: number }) {
  const stroke = size * 0.12, gap = 2.5;
  return (
    <Svg width={size} height={size}>
      {rings.map((ring, i) => {
        const r = size / 2 - stroke / 2 - i * (stroke + gap);
        const circ = 2 * Math.PI * r, pct = Math.max(0, Math.min(1, ring.pct));
        return [
          <Circle key={`t${i}`} cx={size / 2} cy={size / 2} r={r} stroke={ring.color} strokeOpacity={0.22} strokeWidth={stroke} fill="none" />,
          pct > 0 ? (
            <Circle key={`p${i}`} cx={size / 2} cy={size / 2} r={r} stroke={ring.color} strokeWidth={stroke} fill="none" strokeLinecap="round"
              strokeDasharray={`${Math.max(0.001, circ * pct - (pct < 1 ? 0 : 0.01))} ${circ}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
          ) : null,
        ];
      })}
    </Svg>
  );
}

/** Hexagonal award medal: gold when unlocked, graphite when locked. */
export function Medal({ icon, unlocked, size = 84 }: { icon: ComponentProps<typeof Ionicons>['name']; unlocked: boolean; size?: number }) {
  const hex = (r: number) => Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(size / 2 + r * Math.cos(a)).toFixed(1)},${(size / 2 + r * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  const id = unlocked ? 'gold' : 'iron';
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={`${id}Edge`} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={unlocked ? '#ffe9a8' : '#5a5a5e'} />
            <Stop offset="0.5" stopColor={unlocked ? '#d9a33a' : '#3a3a3c'} />
            <Stop offset="1" stopColor={unlocked ? '#fff2c4' : '#5a5a5e'} />
          </LinearGradient>
          <LinearGradient id={`${id}Face`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={unlocked ? '#ffb340' : '#2c2c2e'} />
            <Stop offset="1" stopColor={unlocked ? '#e8590c' : '#1c1c1e'} />
          </LinearGradient>
        </Defs>
        <Polygon points={hex(size / 2 - 1)} fill={`url(#${id}Edge)`} />
        <Polygon points={hex(size / 2 - 7)} fill={`url(#${id}Face)`} />
      </Svg>
      <Ionicons name={icon} size={size * 0.38} color={unlocked ? '#fff8e6' : '#6c6c70'} />
    </View>
  );
}

export function WeekChart({ days, color = colors.lime }: { days: DayTotal[]; color?: string }) {
  const today = localISODate();
  const max = Math.max(60, ...days.map((d) => d.minutes));
  return (
    <View style={c.week}>
      {days.map((d) => {
        const height = d.minutes ? Math.max(6, (d.minutes / max) * 100) : d.count ? 6 : 0;
        const isToday = d.iso === today;
        return (
          <View key={d.iso} style={[c.col, d.iso > today && { opacity: 0.45 }]}>
            <Text style={c.count}>{d.minutes ? `${d.minutes}m` : d.count ? '✓' : ''}</Text>
            <View style={c.track}>
              <View style={[c.bar, { height: `${height}%`, backgroundColor: color, opacity: isToday ? 1 : 0.75 }]} />
            </View>
            <Text style={[c.day, isToday && { color }]}>{isToday ? 'Today' : d.date.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function LineChart({ points, width, color = colors.lime }: { points: { date: string; value: number }[]; width: number; color?: string }) {
  const W = Math.max(240, width), H = 200, fillId = `fill${color.slice(1)}`, P = { l: 40, r: 12, t: 14, b: 26 };
  if (!points.length) return null;
  const values = points.map((p) => p.value);
  let min = Math.min(...values), max = Math.max(...values);
  if (min === max) { min = Math.max(0, min - 1); max += 1; }
  const pad = (max - min) * 0.1; min = Math.max(0, min - pad); max += pad;
  const t0 = parseDate(points[0].date).getTime(), t1 = parseDate(points[points.length - 1].date).getTime();
  const x = (d: string) => (points.length === 1 ? (P.l + W - P.r) / 2 : P.l + ((parseDate(d).getTime() - t0) / (t1 - t0 || 1)) * (W - P.l - P.r));
  const y = (v: number) => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const last = points[points.length - 1];
  const area = points.length > 1 ? `${path}L${x(last.date).toFixed(1)},${H - P.b}L${x(points[0].date).toFixed(1)},${H - P.b}Z` : '';
  const labels = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  return (
    <Svg width={W} height={H}>
      <Defs>
        <LinearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.25} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {[0, 0.5, 1].map((f) => {
        const v = min + f * (max - min);
        return [
          <Line key={`l${f}`} x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={colors.line} strokeDasharray="3 4" />,
          <SvgText key={`t${f}`} x={P.l - 6} y={y(v) + 4} fill={colors.dim} fontSize={10} textAnchor="end">{compact(v)}</SvgText>,
        ];
      })}
      {area ? <Path d={area} fill={`url(#${fillId})`} /> : null}
      <Path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
      {points.map((p, i) => <Circle key={i} cx={x(p.date)} cy={y(p.value)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? color : colors.bg} stroke={color} strokeWidth={2} />)}
      {labels.map((i) => (
        <SvgText key={`d${i}`} x={x(points[i].date)} y={H - 6} fill={colors.dim} fontSize={10} textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
          {parseDate(points[i].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </SvgText>
      ))}
    </Svg>
  );
}

/** Tiny trend line with no axes. */
export function Sparkline({ values, width = 110, height = 44, color = colors.lime }: { values: number[]; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return null;
  let min = Math.min(...values), max = Math.max(...values);
  if (min === max) { min -= 1; max += 1; }
  const x = (i: number) => 3 + (i / (values.length - 1)) * (width - 6);
  const y = (v: number) => 3 + (1 - (v - min) / (max - min)) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
      <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4} fill={color} />
    </Svg>
  );
}

export function LevelRing({ pct, level, size = 96 }: { pct: number; level: number; size?: number }) {
  const r = size / 2 - 7, circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.line} strokeWidth={7} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.lime} strokeWidth={7} fill="none" strokeLinecap="round"
          strokeDasharray={`${(circ * pct) / 100} ${circ}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <Text style={{ color: colors.text, fontSize: size * 0.3, fontWeight: '800' }}>{level}</Text>
      <Text style={{ color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1 }}>LEVEL</Text>
    </View>
  );
}

const HEAT = ['#1f1f22', '#2f4a14', '#4f7a1c', '#82c22e', colors.lime];

export function Heatmap({ workouts }: { workouts: Workout[] }) {
  const minutes = new Map<string, number>();
  for (const w of workouts) minutes.set(w.performedOn, (minutes.get(w.performedOn) ?? 0) + (w.duration || 30));
  const today = new Date(); today.setHours(12, 0, 0, 0);
  const weeks = 26;
  const start = new Date(today.getTime() - ((today.getDay() + 6) % 7) * DAY - (weeks - 1) * 7 * DAY);
  const cols = Array.from({ length: weeks }, (_, wk) => Array.from({ length: 7 }, (_, d) => {
    const date = new Date(start.getTime() + (wk * 7 + d) * DAY);
    const iso = localISODate(date), m = minutes.get(iso) ?? 0;
    return { iso, future: date > today, level: m === 0 ? 0 : m < 30 ? 1 : m < 50 ? 2 : m < 75 ? 3 : 4 };
  }));
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 3 }}>
        {cols.map((col, i) => (
          <View key={i} style={{ flex: 1, gap: 3 }}>
            {col.map((cell) => <View key={cell.iso} style={{ aspectRatio: 1, borderRadius: 3, backgroundColor: cell.future ? 'transparent' : HEAT[cell.level] }} />)}
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
        <Text style={{ color: colors.dim, fontSize: 11 }}>Less</Text>
        {HEAT.map((h) => <View key={h} style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: h }} />)}
        <Text style={{ color: colors.dim, fontSize: 11 }}>More</Text>
      </View>
    </View>
  );
}

const c = StyleSheet.create({
  week: { flexDirection: 'row', gap: 8, height: 150 },
  col: { flex: 1, alignItems: 'center', gap: 6 },
  count: { color: colors.muted, fontSize: 10, fontWeight: '700', height: 14 },
  track: { flex: 1, width: '100%', maxWidth: 14, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: colors.line, borderStyle: 'dotted' },
  bar: { width: '100%', borderRadius: 7 },
  day: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
