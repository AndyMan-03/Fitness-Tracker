import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addMeasurement, measureTrend, addWeighIn, bmi, formatHeight, fromKg, heightToCm, parseProfile, removeWeighIn, toKg } from '../src/lib/profile.ts';

test('weigh-ins stay sorted and one per day', () => {
  let w = addWeighIn([], '2026-12-10', 80);
  w = addWeighIn(w, '2026-12-01', 82);
  w = addWeighIn(w, '2026-12-10', 79.5);
  assert.deepEqual(w, [{ date: '2026-12-01', kg: 82 }, { date: '2026-12-10', kg: 79.5 }]);
  assert.deepEqual(removeWeighIn(w, '2026-12-01'), [{ date: '2026-12-10', kg: 79.5 }]);
});

test('units round-trip', () => {
  assert.ok(Math.abs(fromKg(toKg(180, 'lb'), 'lb') - 180) < 1e-9);
  assert.equal(toKg(80, 'kg'), 80);
  assert.equal(formatHeight(177.8, 'lb'), `5'10"`);
  assert.equal(formatHeight(177.8, 'kg'), '178 cm');
  assert.equal(heightToCm('lb', '5', '10'), 177.8);
  assert.equal(heightToCm('kg', '20'), null);
  assert.equal(bmi(180, 81), 25);
});

test('bad profile data is cleaned', () => {
  assert.equal(parseProfile(null), null);
  assert.deepEqual(parseProfile({ heightCm: -1, weights: [{ date: '2026-12-02', kg: 80 }, { date: 1 }, { date: '2026-12-01', kg: 81 }] }), {
    heightCm: null, birthYear: null, weights: [{ date: '2026-12-01', kg: 81 }, { date: '2026-12-02', kg: 80 }], measurements: [], updatedAt: '',
  });
});

test('measurements merge by date and trend from the first entry', () => {
  let m = addMeasurement([], '2026-12-05', { waist: 90 });
  m = addMeasurement(m, '2026-12-01', { waist: 92, bodyFat: 20 });
  m = addMeasurement(m, '2026-12-05', { arms: 38 });
  assert.deepEqual(m, [{ date: '2026-12-01', values: { waist: 92, bodyFat: 20 } }, { date: '2026-12-05', values: { waist: 90, arms: 38 } }]);
  assert.deepEqual(measureTrend(m, 'waist'), { value: 90, change: -2, date: '2026-12-05' });
  assert.equal(measureTrend(m, 'chest'), null);
  assert.deepEqual(parseProfile({ measurements: [{ date: '2026-12-01', values: { waist: 90, junk: 1, hips: -3 } }, { date: 2 }] })?.measurements, [{ date: '2026-12-01', values: { waist: 90 } }]);
});
