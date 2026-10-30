// Synthetic checks for the dashboard price advice (src/utils/priceAdvice.ts).
// Run from the repo root: node scripts/test-price-advice.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/priceAdvice.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { priceAdvice, dashboardMessage } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

const limits = { cheapBelow: 1.5, expensiveFrom: 2 };
// Midnight in Copenhagen on 29 October 2026 (UTC+1 after the DST change on 25 October).
const day = Date.UTC(2026, 9, 28, 23);
const at = (hour, minute = 0) => day + hour * 3600000 + minute * 60000;
const series = (hours, kr) => Array.from({ length: hours * 4 }, (_, i) => ({ startsAt: new Date(day + i * 900000), totalOrePerKwh: kr(Math.floor(i / 4)) * 100, priceDkkMwh: 0, gridAndTaxOrePerKwh: 0 }));

// 1. The phone case: expensive all day, before tomorrow's prices are published.
{
  const points = series(24, hour => 2.3 + (hour >= 17 && hour <= 20 ? 0.6 : 0));
  const advice = priceAdvice(points, at(12, 42), limits), message = dashboardMessage(points, at(12, 42), limits);
  assert.equal(advice.kind, 'expensive');
  assert.match(message, /dyr resten af dagen/);
  assert.match(message, /kl\. 13/);
  assert.doesNotMatch(message, /godt tidspunkt/);
}
// 2. Evening peak with a cheap night tomorrow: tell the user to wait.
{
  const points = series(48, hour => [0.9, 0.85, 0.8, 0.8, 0.85, 1, 1.4, 1.8, 2, 1.7, 1.5, 1.4, 1.3, 1.3, 1.4, 1.6, 2, 2.4, 2.6, 2.2, 1.8, 1.5, 1.3, 1.1][hour % 24]);
  const advice = priceAdvice(points, at(17, 20), limits), message = dashboardMessage(points, at(17, 20), limits);
  assert.equal(advice.kind, 'wait');
  assert.match(message, /^Strømmen er dyr lige nu\. Vent til kl\. \d\d/);
}
// 3. Cheap now and nothing cheaper ahead: now is good.
{
  const points = series(24, hour => (hour < 6 ? 0.8 : 1.4));
  const message = dashboardMessage(points, at(2, 10), limits);
  assert.equal(priceAdvice(points, at(2, 10), limits).kind, 'now');
  assert.match(message, /godt tidspunkt/);
}
// 4. Normal and flat: neutral, never "godt tidspunkt".
{
  const points = series(24, () => 1.7);
  const message = dashboardMessage(points, at(15), limits);
  assert.equal(priceAdvice(points, at(15), limits).kind, 'normal');
  assert.doesNotMatch(message, /godt tidspunkt/);
}
console.log('price advice: 4 scenarios pass');
