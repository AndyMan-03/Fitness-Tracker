import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8 } from 'fflate';
import { importHealthExport, parseHealthDate, workoutScanner } from '../src/lib/health.ts';

const XML = `<?xml version="1.0"?><HealthData>
<Record type="HKQuantityTypeIdentifierStepCount" value="10"/>
<Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="31.5" durationUnit="min" totalDistance="5.1" totalDistanceUnit="km" totalEnergyBurned="320" totalEnergyBurnedUnit="kcal" sourceName="Andrew&apos;s Apple Watch" startDate="2026-12-14 07:00:00 -0500" endDate="2026-12-14 07:31:30 -0500">
 <MetadataEntry key="HKIndoorWorkout" value="0"/>
</Workout>
<Workout workoutActivityType="HKWorkoutActivityTypeTraditionalStrengthTraining" duration="45" durationUnit="min" sourceName="Fitness" startDate="2026-12-15 18:00:00 -0500" endDate="2026-12-15 18:45:00 -0500">
 <WorkoutStatistics type="HKQuantityTypeIdentifierActiveEnergyBurned" startDate="x" endDate="y" sum="250.4" unit="Cal"/>
</Workout>
<Workout workoutActivityType="HKWorkoutActivityTypeWalking" duration="1200" durationUnit="s" startDate="2026-12-13 12:00:00 -0500" endDate="2026-12-13 12:20:00 -0500"/>
</HealthData>`;

test('parses Health dates with offsets', () => {
  assert.equal(parseHealthDate('2026-12-14 07:00:00 -0500').toISOString(), '2026-12-14T12:00:00.000Z');
});

test('scanner handles elements split across chunks', () => {
  const out: string[] = [];
  const scan = workoutScanner((w) => out.push(w.title));
  for (let i = 0; i < XML.length; i += 37) scan(XML.slice(i, i + 37));
  scan('', true);
  assert.deepEqual(out, ['Running', 'Traditional strength training', 'Walking']);
});

test('imports from zip and xml files', async () => {
  const zip = zipSync({ 'apple_health_export/export.xml': strToU8(XML), 'apple_health_export/export_cda.xml': strToU8('<x/>') });
  const fromZip = await importHealthExport(new File([zip], 'export.zip', { type: 'application/zip' }));
  const fromXml = await importHealthExport(new File([XML], 'export.xml', { type: 'text/xml' }));
  assert.equal(fromZip.length, 3);
  assert.deepEqual(fromZip, fromXml);
  const [run, lift, walk] = fromZip;
  assert.equal(run.duration, 32);
  assert.equal(run.distanceKm, 5.1);
  assert.equal(run.calories, 320);
  assert.equal(run.activity, "Andrew's Apple Watch");
  assert.equal(lift.calories, 250);
  assert.equal(walk.duration, 20);
  assert.equal(walk.performedOn, '2026-12-13');
});

test('zip without export.xml is rejected', async () => {
  const zip = zipSync({ 'other.txt': strToU8('hi') });
  await assert.rejects(importHealthExport(new File([zip], 'a.zip')), /No export.xml/);
});
