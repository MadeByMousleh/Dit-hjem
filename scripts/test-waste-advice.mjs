// Synthetic checks for the waste page words (src/utils/wasteAdvice.ts).
// Container names are the shapes the public SONFOR/RenoWeb API returns.
// Run from the repo root: node scripts/test-waste-advice.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/wasteAdvice.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { wasteName, wasteDetail, wasteDays, wasteMessage, whenText, reminderText } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

// 1. Raw provider names become plain Danish names, without guessing.
assert.equal(wasteName('Rest, 770L, 1xuge, erhverv'), 'Restaffald');
assert.equal(wasteName('Glas, 370 L 4 uger, erhverv'), 'Glas');
assert.equal(wasteName('Papir/pap, 660 L 4 uger, erhverv '), 'Papir og pap');
assert.equal(wasteName('Plast, 660 L 4 uger, erhverv '), 'Plast');
assert.equal(wasteName('Metal, 370 L 4 uger, erhverv '), 'Metal');
assert.equal(wasteName('Plast/ Metal'), 'Metal og plast');
assert.equal(wasteName('Restaffald/madaffald 240 L'), 'Rest- og madaffald');
assert.equal(wasteName('Farligt affald'), 'Farligt affald');
assert.equal(wasteName('Papir og plast'), 'Papir og plast');
assert.equal(wasteName('Dagrenovation'), 'Restaffald');
assert.equal(wasteName('Juletræer'), 'Juletræer');
// 2. Size and frequency only when the name says so.
assert.equal(wasteDetail('Rest, 770L, 1xuge, erhverv'), '770 L, hver uge');
assert.equal(wasteDetail('Glas, 370 L 4 uger, erhverv'), '370 L, hver 4. uge');
assert.equal(wasteDetail('Madaffald'), '');
// 3. Grouping and relative days in Copenhagen time (now: Thursday 29 October 2026, 10:00).
const now = Date.UTC(2026, 9, 29, 9);
const events = [
  { id: 'a', date: '2026-10-30', title: 'Rest, 770L, 1xuge, erhverv', category: 'andet' },
  { id: 'b', date: '2026-10-30', title: 'Rest, 770L, 1xuge, erhverv', category: 'andet' },
  { id: 'c', date: '2026-10-30', title: 'Glas, 370 L 4 uger, erhverv', category: 'andet' },
  { id: 'd', date: '2026-11-04', title: 'Plast, 660 L 4 uger, erhverv', category: 'plast-papir' },
  { id: 'e', date: '2026-11-25', title: 'Papir/pap, 660 L 4 uger, erhverv', category: 'plast-papir' },
  { id: 'old', date: '2026-10-20', title: 'Metal', category: 'andet' },
];
const days = wasteDays(events, now);
assert.deepEqual(days.map(day => [day.date, day.days, day.items.length]), [['2026-10-30', 1, 2], ['2026-11-04', 6, 1], ['2026-11-25', 27, 1]]);
assert.deepEqual(days.map(whenText), ['I morgen', 'Onsdag', 'Om 27 dage']);
// 4. One sentence: what happens, and what to do.
assert.equal(wasteMessage(days), 'Restaffald og glas bliver hentet i morgen. Sørg for at spanden er til at komme til i morgen tidlig.');
assert.match(wasteMessage(days.slice(1)), /^Næste tømning er på onsdag\. Du skal ikke gøre noget endnu\.$/);
assert.match(wasteMessage(days.slice(2)), /^Ingen tømning den næste uge\. Den næste er onsdag 25\. november\.$/);
assert.equal(wasteMessage([]), undefined);
// 5. Correct singular and plural.
assert.equal(reminderText({ enabled: true, amount: 1, unit: 'days' }), 'Dagen før kl. 07');
assert.equal(reminderText({ enabled: true, amount: 2, unit: 'days' }), '2 dage før kl. 07');
assert.equal(reminderText({ enabled: true, amount: 1, unit: 'hours' }), '1 time før kl. 07');
assert.equal(reminderText({ enabled: true, amount: 3, unit: 'hours' }), '3 timer før kl. 07');
assert.equal(reminderText({ enabled: false, amount: 1, unit: 'days' }), 'Slået fra');
console.log('PASS: waste advice, 5 groups of checks');
