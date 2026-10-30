// Synthetic checks for the heat page words and numbers (src/utils/heatAdvice.ts).
// Run from the repo root: node scripts/test-heat-advice.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/heatAdvice.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { heatOverview, heatMessage, expectationVerdict, coolingVerdict, coolingTip, energyParts } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

const day = i => new Date(Date.UTC(2026, 8, 1 + i)).toISOString().slice(0, 10);
const readings = (count, kwh, expected, temps = () => [65, 35]) => Array.from({ length: count }, (_, i) => {
  const [flowC, returnC] = temps(i);
  return { from: day(i), to: day(i), kwh: kwh(i), expectedKwh: expected(i), heatingWaterM3: null, coolingC: null, flowC, returnC };
});
const history = rows => ({ supplier: 'sonderborg-varme', installation: 'synthetic', year: '2026', fetchedAt: '2026-10-01T07:00:00Z', readings: rows, summary: { actualKwh: rows.reduce((sum, row) => sum + row.kwh, 0), expectedYearKwh: 14000 } });

// 1. Uses more than expected: say so, and give one concrete action.
{
  const rows = readings(30, () => 60, () => 50);
  const overview = heatOverview(history(rows), rows);
  assert.equal(Math.round(overview.change * 100), 20);
  assert.match(heatMessage(overview), /^Du har brugt 20 % mere varme end forventet i år\. Skru en grad ned/);
  assert.deepEqual(expectationVerdict(60, 50), { tone: 'high', text: '20 % over forventet' });
}
// 2. Uses less than expected: friendly, no action needed.
{
  const rows = readings(30, () => 45, () => 50);
  assert.equal(heatMessage(heatOverview(history(rows), rows)), 'Du har brugt 10 % mindre varme end forventet i år. Det går godt.');
}
// 3. Within 5 %: "som forventet".
{
  const rows = readings(30, () => 51, () => 50);
  assert.match(heatMessage(heatOverview(history(rows), rows)), /følger forventningen/);
  assert.equal(expectationVerdict(51, 50).text, 'Som forventet');
}
// 4. Too few days or no expectation: no message rather than a guess.
{
  const rows = readings(5, () => 60, () => 50);
  assert.equal(heatMessage(heatOverview(history(rows), rows)), undefined);
  const missing = readings(30, () => 60, () => null);
  assert.equal(heatMessage(heatOverview(history(missing), missing)), undefined);
  assert.equal(heatOverview(undefined, []), null);
}
// 5. Cooling is compared with the user's own last 30 days, never a fixed target.
{
  const rows = readings(30, () => 50, () => 50, i => i === 29 ? [65, 41] : [65, 35]);
  const { cooling } = heatOverview(history(rows), rows);
  assert.equal(cooling.coolingC, 24);
  assert.equal(cooling.normalC, 30);
  assert.deepEqual(coolingVerdict(cooling), { tone: 'high', text: '6 °C lavere end normalt' });
  assert.match(coolingTip(cooling), /radiatorer/);
  const steady = readings(30, () => 50, () => 50);
  assert.equal(coolingVerdict(heatOverview(history(steady), steady).cooling).text, 'Som normalt');
}
// 6. Latest day and units.
{
  const rows = readings(10, i => i + 1, () => 5);
  assert.deepEqual(heatOverview(history(rows), rows).latest, { date: '2026-09-10', kwh: 10, expectedKwh: 5 });
  assert.deepEqual(energyParts(58.4), { metric: '58,4', unit: 'kWh' });
  assert.deepEqual(energyParts(4230), { metric: '4,23', unit: 'MWh' });
}
console.log('PASS: heat advice, 6 scenarios');
