import { Text, View, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { colors } from '@/lib/theme';
import { compact, DAY, localISODate, parseDate, type DayTotal, type Workout } from '@/lib/stats';

export function WeekChart({ days }: { days: DayTotal[] }) {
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
              <View style={[c.bar, { height: `${height}%` }, isToday && { backgroundColor: colors.lime }]} />
            </View>
            <Text style={[c.day, isToday && { color: colors.lime }]}>{isToday ? 'Today' : d.date.toLocaleDateString(undefined, { weekday: 'short' })}</Text>
          </View>
        );
      })}
    </View>
  );
}

export function LineChart({ points, width }: { points: { date: string; value: number }[]; width: number }) {
  const W = Math.max(240, width), H = 200, P = { l: 40, r: 12, t: 14, b: 26 };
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
        <LinearGradient id="fill" x1="0" x2="0" y1="0" y2="1">
          <Stop offset="0" stopColor={colors.lime} stopOpacity={0.25} />
          <Stop offset="1" stopColor={colors.lime} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {[0, 0.5, 1].map((f) => {
        const v = min + f * (max - min);
        return [
          <Line key={`l${f}`} x1={P.l} x2={W - P.r} y1={y(v)} y2={y(v)} stroke={colors.line} strokeDasharray="3 4" />,
          <SvgText key={`t${f}`} x={P.l - 6} y={y(v) + 4} fill={colors.dim} fontSize={10} textAnchor="end">{compact(v)}</SvgText>,
        ];
      })}
      {area ? <Path d={area} fill="url(#fill)" /> : null}
      <Path d={path} stroke={colors.lime} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
      {points.map((p, i) => <Circle key={i} cx={x(p.date)} cy={y(p.value)} r={i === points.length - 1 ? 5 : 3} fill={i === points.length - 1 ? colors.lime : colors.bg} stroke={colors.lime} strokeWidth={2} />)}
      {labels.map((i) => (
        <SvgText key={`d${i}`} x={x(points[i].date)} y={H - 6} fill={colors.dim} fontSize={10} textAnchor={points.length === 1 ? 'middle' : i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'}>
          {parseDate(points[i].date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </SvgText>
      ))}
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

const HEAT = ['#20241d', '#3a4a26', '#5d7a33', '#8fbf45', colors.lime];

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
  track: { flex: 1, width: '100%', maxWidth: 36, justifyContent: 'flex-end', backgroundColor: '#1c2019', borderRadius: 8, overflow: 'hidden' },
  bar: { width: '100%', backgroundColor: colors.limeDark, borderRadius: 8 },
  day: { color: colors.muted, fontSize: 11, fontWeight: '600' },
});
