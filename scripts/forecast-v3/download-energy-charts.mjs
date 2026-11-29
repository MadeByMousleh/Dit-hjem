// Downloads German actual power data from Energy-Charts (Fraunhofer ISE, CC BY 4.0) as hourly means in MW.
// Used to train weather-to-production and demand models for Germany. One file per month,
// written once, in .tmp/huslyg-v3/energy-charts/. The API allows about 2 requests per minute.
// Usage: node scripts/forecast-v3/download-energy-charts.mjs [YYYY-MM first month]
import {mkdir, stat, writeFile} from 'node:fs/promises';

const folder = '.tmp/huslyg-v3/energy-charts';
await mkdir(folder, {recursive: true});
const keep = ['Load', 'Residual load', 'Wind offshore', 'Wind onshore', 'Solar', 'Fossil gas', 'Fossil hard coal',
  'Fossil brown coal / lignite', 'Nuclear', 'Cross border electricity trading', 'Hydro pumped storage', 'Biomass'];
const first = process.argv[2] ?? '2019-10';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const months = [];
for (let d = new Date(first + '-01T00:00:00Z'); d <= new Date(); d.setUTCMonth(d.getUTCMonth() + 1)) months.push(d.toISOString().slice(0, 7));
const thisMonth = new Date().toISOString().slice(0, 7);
// The previous month is fetched again too: a file written during that month stops at the day it was written.
const lastMonthDate = new Date(); lastMonthDate.setUTCDate(1); lastMonthDate.setUTCMonth(lastMonthDate.getUTCMonth() - 1);
const lastMonth = lastMonthDate.toISOString().slice(0, 7);
let failed = 0;
for (const month of months) {
  const file = `${folder}/de-${month}.csv`;
  if (month !== thisMonth && month !== lastMonth && await stat(file).then(() => true).catch(() => false)) continue;
  const start = month + '-01T00:00Z';
  const next = new Date(month + '-01T00:00:00Z'); next.setUTCMonth(next.getUTCMonth() + 1);
  const url = `https://api.energy-charts.info/public_power?country=de&start=${start}&end=${new Date(next - 60000).toISOString().slice(0, 16)}Z`;
  let body;
  for (let attempt = 0; attempt < 4 && !body; attempt++) {
    const response = await fetch(url, {signal: AbortSignal.timeout(120000)}).catch(() => null);
    if (response?.ok) body = await response.json();
    else await sleep(65000 * (attempt + 1));
  }
  if (!body?.unix_seconds?.length) { failed++; console.error('failed', month); continue; }
  const series = keep.map(name => body.production_types.find(p => p.name === name)?.data ?? null);
  const hours = new Map();
  body.unix_seconds.forEach((t, i) => {
    const hour = Math.floor(t / 3600) * 3600;
    const row = hours.get(hour) ?? {n: 0, sums: keep.map(() => 0), counts: keep.map(() => 0)};
    series.forEach((data, k) => { const v = data?.[i]; if (Number.isFinite(v)) { row.sums[k] += v; row.counts[k]++; } });
    row.n++;
    hours.set(hour, row);
  });
  const lines = ['HourUTC;' + keep.join(';')];
  for (const [hour, row] of [...hours].sort((a, b) => a[0] - b[0])) {
    lines.push(new Date(hour * 1000).toISOString().slice(0, 19).replace('T', ' ') + ';' +
      row.sums.map((s, k) => row.counts[k] ? (s / row.counts[k]).toFixed(1) : '').join(';'));
  }
  await writeFile(file, lines.join('\n') + '\n');
  console.log(month, hours.size, 'hours');
  await sleep(31000);
}
if (failed) process.exitCode = 1;
