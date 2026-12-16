/** Personal stats. Stored in kg/cm and shown in the user's unit. Synced as a doc row; see docs.ts. */
export type Unit = 'lb' | 'kg';
export type WeighIn = { date: string; kg: number };
export const MEASURES = [
  { key: 'waist', label: 'Waist' }, { key: 'chest', label: 'Chest' }, { key: 'arms', label: 'Arms' },
  { key: 'hips', label: 'Hips' }, { key: 'thighs', label: 'Thighs' }, { key: 'bodyFat', label: 'Body fat' },
] as const;
export type MeasureKey = (typeof MEASURES)[number]['key'];
/** Lengths in cm; body fat in percent. */
export type Measurement = { date: string; values: Partial<Record<MeasureKey, number>> };
export type Profile = { heightCm: number | null; birthYear: number | null; weights: WeighIn[]; measurements: Measurement[]; updatedAt: string };

export const EMPTY_PROFILE: Profile = { heightCm: null, birthYear: null, weights: [], measurements: [], updatedAt: '' };
const LB_PER_KG = 2.20462;
const MAX_WEIGH_INS = 1000;

export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value / LB_PER_KG);
export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg * LB_PER_KG);

/** Adds a weigh-in, replacing any on the same date, oldest first. */
export function addWeighIn(weights: WeighIn[], date: string, kg: number): WeighIn[] {
  const next = [...weights.filter((w) => w.date !== date), { date, kg: Math.round(kg * 100) / 100 }];
  return next.sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_WEIGH_INS);
}

/** Merges values into the entry for `date`, oldest first. */
export function addMeasurement(list: Measurement[], date: string, values: Measurement['values']): Measurement[] {
  const prev = list.find((m) => m.date === date)?.values ?? {};
  const next = [...list.filter((m) => m.date !== date), { date, values: { ...prev, ...values } }];
  return next.sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_WEIGH_INS);
}

/** Latest logged value for a measure, and its change since the first time it was logged. */
export function measureTrend(list: Measurement[], key: MeasureKey): { value: number; change: number; date: string } | null {
  const logged = list.filter((m) => m.values[key] !== undefined);
  if (!logged.length) return null;
  const last = logged[logged.length - 1];
  return { value: last.values[key]!, change: last.values[key]! - logged[0].values[key]!, date: last.date };
}

/** Lengths show in inches for lb users and cm for kg users. */
export const lengthUnit = (unit: Unit) => (unit === 'kg' ? 'cm' : 'in');
export const toCm = (value: number, unit: Unit) => (unit === 'kg' ? value : value * 2.54);
export const fromCm = (cm: number, unit: Unit) => (unit === 'kg' ? cm : cm / 2.54);

export const removeWeighIn = (weights: WeighIn[], date: string) => weights.filter((w) => w.date !== date);

export function parseProfile(x: unknown): Profile | null {
  if (!x || typeof x !== 'object') return null;
  const p = x as Partial<Profile>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null);
  return {
    heightCm: num(p.heightCm),
    birthYear: num(p.birthYear),
    weights: Array.isArray(p.weights)
      ? p.weights.filter((w): w is WeighIn => !!w && typeof w.date === 'string' && num(w.kg) !== null).sort((a, b) => a.date.localeCompare(b.date))
      : [],
    measurements: Array.isArray(p.measurements)
      ? p.measurements
        .filter((m): m is Measurement => !!m && typeof m.date === 'string' && !!m.values && typeof m.values === 'object')
        .map((m) => ({ date: m.date, values: Object.fromEntries(MEASURES.flatMap(({ key }) => (num(m.values[key]) ? [[key, m.values[key]]] : []))) }))
        .sort((a, b) => a.date.localeCompare(b.date))
      : [],
    updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : '',
  };
}

export const ageFrom = (birthYear: number | null, now = new Date()) => (birthYear ? now.getFullYear() - birthYear : null);

export function bmi(heightCm: number | null, kg: number | undefined): number | null {
  if (!heightCm || !kg) return null;
  const m = heightCm / 100;
  return Math.round((kg / (m * m)) * 10) / 10;
}

/** `5'10"` for lb users, `178 cm` for kg users. */
export function formatHeight(cm: number | null, unit: Unit): string | null {
  if (!cm) return null;
  if (unit === 'kg') return `${Math.round(cm)} cm`;
  const inches = Math.round(cm / 2.54);
  return `${Math.floor(inches / 12)}'${inches % 12}"`;
}

/** Height entered as feet + inches (lb users) or cm (kg users). */
export function heightToCm(unit: Unit, a: string, b = ''): number | null {
  const cm = unit === 'kg' ? Number(a) : (Number(a || 0) * 12 + Number(b || 0)) * 2.54;
  return Number.isFinite(cm) && cm >= 50 && cm <= 272 ? Math.round(cm * 10) / 10 : null;
}
