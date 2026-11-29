// Downloads Energinet Energi Data Service history for the V3 forecast (CC BY 4.0, "Kilde: Energinet").
// Prices for Denmark and its neighbours, Danish production and consumption, and Energinet's
// wind and solar forecasts as issued. Files are written once per period to .tmp/huslyg-v3/energinet/.
// Usage: node scripts/forecast-v3/download-energinet.mjs
import {mkdir, stat, writeFile} from 'node:fs/promises';

const folder = '.tmp/huslyg-v3/energinet';
await mkdir(folder, {recursive: true});
const areas = ['DK1', 'DK2', 'DE', 'NO2', 'SE3', 'SE4'];
const halfYears = (from, to) => {
  const out = [];
  for (let d = new Date(from + 'T00:00:00Z'); d < new Date(to + 'T00:00:00Z');) {
    const next = new Date(d); next.setUTCMonth(next.getUTCMonth() + 6);
    const end = next < new Date(to + 'T00:00:00Z') ? next : new Date(to + 'T00:00:00Z');
    out.push([d.toISOString().slice(0, 10), end.toISOString().slice(0, 10)]);
    d = next;
  }
  return out;
};
const today = new Date().toISOString().slice(0, 10);
const tomorrow = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);
const sources = [
  {dataset: 'Elspotprices', columns: 'HourUTC,PriceArea,SpotPriceDKK,SpotPriceEUR', areas, periods: halfYears('2019-10-01', '2025-10-01')},
  {dataset: 'DayAheadPrices', columns: 'TimeUTC,PriceArea,DayAheadPriceDKK,DayAheadPriceEUR', areas, periods: halfYears('2025-10-01', tomorrow)},
  {dataset: 'ProductionConsumptionSettlement', areas: ['DK1', 'DK2'], periods: halfYears('2019-10-01', today),
    columns: ['HourUTC', 'PriceArea', 'GrossConsumptionMWh', 'OffshoreWindLt100MW_MWh', 'OffshoreWindGe100MW_MWh',
      'OnshoreWindLt50kW_MWh', 'OnshoreWindGe50kW_MWh', 'SolarPowerLt10kW_MWh', 'SolarPowerGe10Lt40kW_MWh',
      'SolarPowerGe40kW_MWh', 'SolarPowerSelfConMWh', 'ExchangeGE_MWh', 'ExchangeNO_MWh', 'ExchangeSE_MWh',
      'ExchangeGreatBelt_MWh', 'ExchangeNL_MWh'].join(',')},
  {dataset: 'Forecasts_Hour', areas, periods: halfYears('2019-10-01', tomorrow),
    columns: 'HourUTC,PriceArea,ForecastType,ForecastDayAhead,ForecastCurrent,TimestampUTC'},
];

async function download({dataset, columns, areas: filterAreas}, [start, end]) {
  const file = `${folder}/${dataset}-${start}.csv`;
  // Settlement data arrives about two weeks late, so a period counts as complete only 30 days after it ends.
  const complete = end < new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);
  if (complete && await stat(file).then(s => s.size > 1000).catch(e => { if (e.code !== 'ENOENT') throw e; return false; })) return 'cached';
  const url = new URL(`https://api.energidataservice.dk/dataset/${dataset}/download`);
  url.search = new URLSearchParams({start, end, format: 'csv', columns, filter: JSON.stringify({PriceArea: filterAreas})});
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(url, {signal: AbortSignal.timeout(120000)}).catch(e => ({ok: false, status: 0, error: e}));
    if ((response.status === 429 || response.status >= 500 || response.status === 0) && attempt < 4) {
      await new Promise(r => setTimeout(r, ((Number(response.headers?.get('retry-after')) || 20) * 1000) * (attempt + 1)));
      continue;
    }
    if (!response.ok) throw Error(`${dataset} ${start} HTTP ${response.status}`);
    const csv = await response.text();
    const header = columns.replaceAll(',', ';');
    if (!csv.startsWith(header)) throw Error(`Unexpected header for ${dataset} ${start}: ${csv.slice(0, 120)}`);
    await writeFile(file, csv);
    return `${csv.split('\n').length - 2} rows`;
  }
}

let failed = 0;
await Promise.all(sources.map(async source => {
  for (const period of source.periods) {
    try { console.log(source.dataset, period[0], await download(source, period)); }
    catch (error) { failed++; console.error(error.message); }
  }
}));
if (failed) process.exitCode = 1;
