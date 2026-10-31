// Synthetic checks for the El page words (src/utils/electricityAdvice.ts).
// Run from the repo root: node scripts/test-electricity-advice.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/electricityAdvice.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { electricityMessage, dayVerdict, cheapShareVerdict, baselineShare, baselineTip, roundedWatts } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const nb = ' ';
const now = Date.parse('2026-10-30T10:00:00Z');
const yesterday = { date: '2026-10-29', kwh: 12.4 };

// 1. Over a normal day, with a high baseline: verdict first, then the standby action.
assert.equal(electricityMessage({ latest: yesterday, normalKwh: 10, baseline: { watts: 210, kwhPerDay: 5 }, cheapShare: 0.2, connected: true }, now),
  `I går brugte du 12,4${nb}kWh, 24${nb}% mere end en normal dag. 50${nb}% af en normal dag går til grundforbrug. Sluk det, der står på standby.`);
// 2. Under normal, few cheap hours: suggest moving washing.
assert.equal(electricityMessage({ latest: { date: '2026-10-29', kwh: 8 }, normalKwh: 10, baseline: { watts: 100, kwhPerDay: 2.4 }, cheapShare: 0.15, connected: true }, now),
  `I går brugte du 8${nb}kWh, 20${nb}% mindre end en normal dag. Start vask og opvask i de billige timer, så bliver regningen mindre.`);
// 3. Normal day, good timing: friendly confirmation.
assert.equal(electricityMessage({ latest: { date: '2026-10-29', kwh: 10.3 }, normalKwh: 10, cheapShare: 0.34, connected: true }, now),
  `I går brugte du 10,3${nb}kWh, som en helt normal dag. Du bruger allerede meget strøm, når den er billig.`);
// 4. Older day, no normal yet: only the fact, with the date.
assert.equal(electricityMessage({ latest: { date: '2026-10-25', kwh: 9 }, normalKwh: null, connected: true }, now), `25. oktober brugte du 9${nb}kWh.`);
// 5. Not connected: one invitation. Unknown: nothing, so a skeleton is shown.
assert.equal(electricityMessage({ connected: false }, now), 'Forbind Eloverblik, så holder vi øje med dit elforbrug for dig.');
assert.equal(electricityMessage({ connected: null }, now), null);
// Verdicts and helpers.
assert.deepEqual(dayVerdict(10.4, 10), { text: 'Som en normal dag', tone: null, icon: 'check' });
assert.equal(dayVerdict(10, 0), null);
assert.equal(cheapShareVerdict(0.31).text, 'Godt timet');
assert.equal(cheapShareVerdict(0.24), null);
assert.equal(cheapShareVerdict(0.1).text, 'Kan flyttes');
assert.equal(baselineShare({ watts: 100, kwhPerDay: 2.4 }, null), null);
assert.match(baselineTip(0.5), /standby/);
assert.equal(roundedWatts(184), 180);
assert.equal(roundedWatts(3), 10);
console.log('electricity advice: 5 scenarios and helpers pass');
