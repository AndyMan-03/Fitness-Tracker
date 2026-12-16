/** Personal stats. Stored in kg/cm and shown in the user's unit. Synced via the Supabase user's metadata (no extra table). */
export type Unit = 'lb' | 'kg';
export type WeighIn = { date: string; kg: number };
export type Profile = { heightCm: number | null; birthYear: number | null; weights: WeighIn[]; updatedAt: string };

export const EMPTY_PROFILE: Profile = { heightCm: null, birthYear: null, weights: [], updatedAt: '' };
const LB_PER_KG = 2.20462;
const MAX_WEIGH_INS = 1000;

export const toKg = (value: number, unit: Unit) => (unit === 'kg' ? value : value / LB_PER_KG);
export const fromKg = (kg: number, unit: Unit) => (unit === 'kg' ? kg : kg * LB_PER_KG);

/** Adds a weigh-in, replacing any on the same date, oldest first. */
export function addWeighIn(weights: WeighIn[], date: string, kg: number): WeighIn[] {
  const next = [...weights.filter((w) => w.date !== date), { date, kg: Math.round(kg * 100) / 100 }];
  return next.sort((a, b) => a.date.localeCompare(b.date)).slice(-MAX_WEIGH_INS);
}

export const removeWeighIn = (weights: WeighIn[], date: string) => weights.filter((w) => w.date !== date);

/** The more recently edited of two profiles; `a` wins ties. */
export const newerProfile = (a: Profile, b: Profile) => (b.updatedAt > a.updatedAt ? b : a);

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
