import type { HeatHistory, HeatReading } from '../services/private-heating';
import { dailyHeatPoints } from './heatingChart';
import { dailyTemperaturePoints } from './heatingTemperature';

// Pure numbers and words for the heat page, so the header and the cards can never disagree.
const GJ_PER_KWH = 0.0036;
const DAY = 86400000;
// Energistyrelsen (sparenergi.dk): each degree lower indoor temperature saves about 5 % heat.
export const HEAT_SAVING_PER_DEGREE = 0.05;
// Within this share of the expectation we say "som forventet".
const SAME = 0.05;
// Cooling within this many degrees of the user's own normal counts as normal.
const COOLING_SAME_C = 2;

export type HeatOverview = {
  year: string;
  usedKwh: number | null;
  expectedYearKwh: number | null;
  // Measured days compared with the supplier's expectation for exactly the same days.
  change: number | null;
  latest: { date: string; kwh: number; expectedKwh: number | null } | null;
  cooling: { date: string; flowC: number; returnC: number; coolingC: number; normalC: number | null } | null;
};

export function heatOverview(history: HeatHistory | undefined, readings: HeatReading[]): HeatOverview | null {
  if (!history) return null;
  const year = dailyHeatPoints(history.readings);
  const compared = year.filter(point => point.actual !== null && point.expected !== null);
  const actual = compared.reduce((sum, point) => sum + point.actual!, 0), expected = compared.reduce((sum, point) => sum + point.expected!, 0);
  const measured = year.filter(point => point.actual !== null);
  const usedKwh = history.summary?.actualKwh ?? (measured.length ? measured.reduce((sum, point) => sum + point.actual!, 0) / GJ_PER_KWH : null);
  const days = dailyHeatPoints(readings).filter(point => point.actual !== null);
  const last = days[days.length - 1];
  const temperatures = dailyTemperaturePoints(readings).filter(point => point.flowC !== null && point.returnC !== null);
  const hot = temperatures[temperatures.length - 1];
  let cooling: HeatOverview['cooling'] = null;
  if (hot) {
    const since = new Date(Date.parse(`${hot.date}T12:00:00Z`) - 30 * DAY).toISOString().slice(0, 10);
    const before = temperatures.filter(point => point.date < hot.date && point.date >= since);
    cooling = { date: hot.date, flowC: hot.flowC!, returnC: hot.returnC!, coolingC: hot.flowC! - hot.returnC!,
      normalC: before.length >= 5 ? before.reduce((sum, point) => sum + point.flowC! - point.returnC!, 0) / before.length : null };
  }
  return {
    year: history.year,
    usedKwh,
    expectedYearKwh: history.summary?.expectedYearKwh ?? null,
    change: compared.length >= 7 && expected > 0 ? actual / expected - 1 : null,
    latest: last ? { date: last.date, kwh: last.actual! / GJ_PER_KWH, expectedKwh: last.expected === null ? null : last.expected / GJ_PER_KWH } : null,
    cooling,
  };
}

export type Verdict = { tone: 'low' | 'high' | null; text: string };

// "8 % under forventet", "Som forventet": a verdict, never an explanation.
export function expectationVerdict(actual: number | null | undefined, expected: number | null | undefined): Verdict | null {
  if (actual == null || expected == null || !(expected > 0)) return null;
  const change = actual / expected - 1;
  if (Math.abs(change) <= SAME) return { tone: null, text: 'Som forventet' };
  return { tone: change > 0 ? 'high' : 'low', text: `${Math.round(Math.abs(change) * 100)} % ${change > 0 ? 'over' : 'under'} forventet` };
}

export function coolingVerdict(cooling: HeatOverview['cooling']): Verdict | null {
  if (!cooling || cooling.normalC === null) return null;
  const change = cooling.coolingC - cooling.normalC;
  if (Math.abs(change) <= COOLING_SAME_C) return { tone: null, text: 'Som normalt' };
  return { tone: change > 0 ? 'low' : 'high', text: `${Math.round(Math.abs(change))} °C ${change > 0 ? 'bedre' : 'lavere'} end normalt` };
}

// One short, friendly sentence: verdict first, then what to do.
export function heatMessage(overview: HeatOverview | null): string | undefined {
  if (!overview || overview.change === null) return undefined;
  const share = Math.round(Math.abs(overview.change) * 100);
  if (Math.abs(overview.change) <= SAME) return 'Dit varmeforbrug følger forventningen i år. Godt klaret.';
  if (overview.change < 0) return `Du har brugt ${share} % mindre varme end forventet i år. Det går godt.`;
  return `Du har brugt ${share} % mere varme end forventet i år. Skru en grad ned, så sparer du ca. ${Math.round(HEAT_SAVING_PER_DEGREE * 100)} % varme.`;
}

export function coolingTip(cooling: HeatOverview['cooling']): string {
  const verdict = coolingVerdict(cooling);
  return verdict?.tone === 'high' ? 'Tjek at ingen radiatorer står helt åbne.' : 'Jo større afkøling, jo bedre udnytter du varmen.';
}

const number = (value: number, digits: number) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: digits }).format(value);
// Energy with one unit family: kWh for days, MWh once it passes 1000 kWh.
export function energyParts(kwh: number): { metric: string; unit: string } {
  if (kwh >= 1000) return { metric: number(kwh / 1000, kwh >= 10000 ? 1 : 2), unit: 'MWh' };
  return { metric: number(kwh, kwh >= 100 ? 0 : 1), unit: 'kWh' };
}
export const energyText = (kwh: number | null | undefined) => kwh == null ? '–' : (({ metric, unit }) => `${metric} ${unit}`)(energyParts(kwh));
