import { Unzip, UnzipInflate } from 'fflate';
import { activityName, localISODate, type Workout } from './stats.ts';

const ATTR = /([A-Za-z]+)="([^"]*)"/g;

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(ATTR)) out[m[1]] = m[2];
  return out;
}

function decodeXml(s: string): string {
  return s.replace(/&(amp|lt|gt|quot|apos|#\d+);/g, (_, e: string) =>
    e === 'amp' ? '&' : e === 'lt' ? '<' : e === 'gt' ? '>' : e === 'quot' ? '"' : e === 'apos' ? "'" : String.fromCharCode(Number(e.slice(1))),
  );
}

/** Apple Health dates look like "2026-12-15 07:30:12 -0500". */
export function parseHealthDate(value: string): Date {
  const m = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2}) ([+-]\d{2})(\d{2})$/);
  return new Date(m ? `${m[1]}T${m[2]}${m[3]}:${m[4]}` : value);
}

function minutes(value: string | undefined, unit: string | undefined): number | null {
  const n = Number(value);
  if (!value || !Number.isFinite(n)) return null;
  if (unit === 's' || unit === 'sec') return n / 60;
  if (unit === 'hr' || unit === 'h') return n * 60;
  return n;
}
function kcal(value: string | undefined, unit: string | undefined): number | undefined {
  const n = Number(value);
  if (!value || !n) return undefined;
  return unit === 'kJ' ? n / 4.184 : n;
}
function km(value: string | undefined, unit: string | undefined): number | undefined {
  const n = Number(value);
  if (!value || !n) return undefined;
  if (unit === 'mi') return n * 1.609344;
  if (unit === 'm') return n / 1000;
  if (unit === 'yd') return n * 0.0009144;
  return n;
}

/** Turns one `<Workout …>…</Workout>` element from export.xml into a Fitness Tracker workout. */
export function parseWorkoutElement(xml: string): Workout | null {
  const open = xml.match(/^<Workout\b[^>]*>/)?.[0];
  if (!open) return null;
  const a = attrs(open);
  if (!a.startDate || !a.workoutActivityType) return null;
  const start = parseHealthDate(a.startDate);
  if (Number.isNaN(start.getTime())) return null;
  let calories = kcal(a.totalEnergyBurned, a.totalEnergyBurnedUnit);
  let distanceKm = km(a.totalDistance, a.totalDistanceUnit);
  for (const m of xml.matchAll(/<WorkoutStatistics\b[^>]*>/g)) {
    const s = attrs(m[0]);
    if (!calories && s.type === 'HKQuantityTypeIdentifierActiveEnergyBurned') calories = kcal(s.sum, s.unit);
    if (!distanceKm && /^HKQuantityTypeIdentifierDistance/.test(s.type ?? '')) distanceKm = km(s.sum, s.unit);
  }
  const duration = minutes(a.duration, a.durationUnit);
  const type = a.workoutActivityType.replace(/^HKWorkoutActivityType/, '');
  const key = `${a.startDate}|${type}`;
  return {
    id: `health-${key}`,
    healthId: key,
    source: 'health',
    title: activityName(type.charAt(0).toLowerCase() + type.slice(1)),
    activity: a.sourceName ? decodeXml(a.sourceName) : undefined,
    performedOn: localISODate(start),
    duration: duration === null ? null : Math.round(duration),
    notes: '',
    sets: [],
    calories: calories && Math.round(calories),
    distanceKm,
    createdAt: start.toISOString(),
  };
}

/** Streams text and pulls out complete `<Workout>` elements without holding the whole export in memory. */
export function workoutScanner(onWorkout: (w: Workout) => void) {
  let buffer = '';
  return (chunk: string, final = false) => {
    buffer += chunk;
    let pos = 0;
    for (;;) {
      const start = buffer.indexOf('<Workout ', pos);
      if (start < 0) { pos = Math.max(pos, buffer.length - 16); break; }
      const tagEnd = buffer.indexOf('>', start);
      if (tagEnd < 0) { pos = start; break; }
      let end: number;
      if (buffer[tagEnd - 1] === '/') end = tagEnd + 1;
      else {
        const close = buffer.indexOf('</Workout>', tagEnd);
        if (close < 0) { pos = start; break; }
        end = close + '</Workout>'.length;
      }
      const w = parseWorkoutElement(buffer.slice(start, end));
      if (w) onWorkout(w);
      pos = end;
    }
    buffer = final ? '' : buffer.slice(pos);
  };
}

export type ImportProgress = (fraction: number) => void;

/** Reads Apple Health's export.zip (or the export.xml inside it) and returns its workouts. */
export async function importHealthExport(file: File, onProgress?: ImportProgress): Promise<Workout[]> {
  const found: Workout[] = [];
  const scan = workoutScanner((w) => found.push(w));
  const decoder = new TextDecoder();
  const isZip = /\.zip$/i.test(file.name) || file.type.includes('zip');
  let read = 0;
  const reader = file.stream().getReader();

  if (!isZip) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      read += value.length;
      scan(decoder.decode(value, { stream: true }));
      onProgress?.(read / file.size);
    }
    scan(decoder.decode(), true);
    return found;
  }

  let sawExport = false;
  await new Promise<void>((resolve, reject) => {
    const unzip = new Unzip((entry) => {
      if (!/(^|\/)export\.xml$/.test(entry.name)) return;
      sawExport = true;
      entry.ondata = (err, data, final) => {
        if (err) return reject(err);
        scan(decoder.decode(data, { stream: !final }), final);
        if (final) resolve();
      };
      entry.start();
    });
    unzip.register(UnzipInflate);
    (async () => {
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) { unzip.push(new Uint8Array(0), true); break; }
          read += value.length;
          unzip.push(value);
          onProgress?.(read / file.size);
        }
        if (!sawExport) reject(new Error('No export.xml found in that zip. Pick the export.zip from the Health app.'));
      } catch (e) {
        reject(e);
      }
    })();
  });
  return found;
}
