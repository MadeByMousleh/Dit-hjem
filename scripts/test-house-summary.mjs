// Synthetic checks for the Boligen summary sentence (src/utils/houseSummary.ts).
// Run from the repo root: node scripts/test-house-summary.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/houseSummary.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { houseSummary } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
const now = new Date('2026-10-30T12:00:00Z');

assert.equal(houseSummary({ walls: 'Mursten', area: 134, year: 1962, heating: 'Fjernvarme', rebuilt: 1969, now }),
  'Et murstenshus på 134 m² fra 1962. Det er 64 år gammelt og har fjernvarme. Ombygget i 1969.');
assert.equal(houseSummary({ walls: 'Træ', area: 1250, now }), 'Et træhus på 1.250 m².');
assert.equal(houseSummary({ year: 2001, heating: 'Varmepumpe', now }), 'Et hus fra 2001. Det er 25 år gammelt og har varmepumpe.');
// Unknown or odd values are left out, never guessed.
assert.equal(houseSummary({ walls: 'Andet materiale', heating: 'Ingen varmeinstallation', now }), undefined);
assert.equal(houseSummary({ year: 3000, rebuilt: 1950, area: 90, now }), 'Et hus på 90 m².');
assert.equal(houseSummary({ now }), undefined);
console.log('PASS: house summary, 6 cases');
