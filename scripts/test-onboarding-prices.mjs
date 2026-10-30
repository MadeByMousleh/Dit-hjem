// Synthetic checks for the intro price question (src/utils/onboardingPrices.ts).
// Run from the repo root: node scripts/test-onboarding-prices.mjs
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const out = await build({ entryPoints: ['src/utils/onboardingPrices.ts'], bundle: true, write: false, format: 'esm', platform: 'node' });
const { todayHourly, suggestLimits, countHours, hoursText } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

// Copenhagen midnight on 30 October 2026 is 23:00 UTC the day before.
const midnight = Date.UTC(2026, 9, 29, 23);
const kr = [0.9, 0.85, 0.8, 0.8, 0.85, 1, 1.4, 1.8, 2, 1.7, 1.5, 1.4, 1.3, 1.3, 1.4, 1.6, 2, 2.4, 2.6, 2.2, 1.8, 1.5, 1.3, 1.1];
const points = [...Array.from({ length: 96 }, (_, i) => ({ startsAt: new Date(midnight + i * 900000), totalOrePerKwh: kr[Math.floor(i / 4)] * 100 })),
  { startsAt: new Date(midnight + 25 * 3600000), totalOrePerKwh: 999, forecast: true }];
const hours = todayHourly(points, midnight + 10 * 3600000);
assert.equal(hours.length, 24);
assert.equal(hours[0].price, 0.9);
// 1. The suggestion splits today in thirds and always keeps cheap below expensive.
const limits = suggestLimits(hours);
assert.deepEqual(limits, { cheapBelow: 1.3, expensiveFrom: 1.7 });
assert.deepEqual(countHours(hours, limits), { cheap: 7, expensive: 8, normal: 9 }); // 1,30 kr is not below 1,30 kr
// 2. Flat prices still give a valid gap of at least 0,10 kr.
const flat = suggestLimits(Array.from({ length: 24 }, () => ({ price: 2 })));
assert.ok(flat.expensiveFrom - flat.cheapBelow >= 0.099);
// 3. Without a full day of prices, the app defaults are used.
assert.deepEqual(suggestLimits(hours.slice(0, 5)), { cheapBelow: 1.5, expensiveFrom: 2 });
// 4. Forecasts and other days are never mixed in.
assert.equal(todayHourly(points, midnight + 30 * 3600000).length, 0);
assert.equal(hoursText(1), '1 time');
assert.equal(hoursText(9), '9 timer');
console.log('PASS: onboarding prices, 4 groups of checks');
