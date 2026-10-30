import { defaultPriceLimits, type PriceLimits } from './priceLimits';

// Today's real prices for the intro question "when is power cheap or expensive for you?".
type Point = { startsAt: Date; totalOrePerKwh: number; forecast?: boolean };
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: '2-digit', day: '2-digit' });
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Copenhagen', hour: '2-digit', hourCycle: 'h23' });

// Average price per Copenhagen hour today, in kr/kWh. Forecasts are never used.
export function todayHourly(points: Point[], now = Date.now()): { hour: number; price: number }[] {
  const today = dayKey.format(now), sums = new Map<number, { sum: number; count: number }>();
  for (const point of points) {
    if (point.forecast || !Number.isFinite(+point.startsAt) || !Number.isFinite(point.totalOrePerKwh) || dayKey.format(point.startsAt) !== today) continue;
    const hour = Number(hourOf.format(point.startsAt)), entry = sums.get(hour) ?? { sum: 0, count: 0 };
    entry.sum += point.totalOrePerKwh / 100; entry.count++; sums.set(hour, entry);
  }
  return [...sums].sort((a, b) => a[0] - b[0]).map(([hour, { sum, count }]) => ({ hour, price: sum / count }));
}

const round = (value: number) => Math.round(value * 10) / 10;
// A starting point only: the cheapest third of today's hours is "cheap", the dearest third "expensive".
export function suggestLimits(hours: { price: number }[]): PriceLimits {
  if (hours.length < 12) return defaultPriceLimits;
  const sorted = hours.map(hour => hour.price).sort((a, b) => a - b);
  const at = (share: number) => sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))]!;
  const cheapBelow = Math.max(0, round(at(1 / 3)));
  const expensiveFrom = Math.max(cheapBelow + 0.1, round(at(2 / 3)));
  return { cheapBelow, expensiveFrom: round(expensiveFrom) };
}

export function countHours(hours: { price: number }[], limits: PriceLimits) {
  let cheap = 0, expensive = 0;
  for (const { price } of hours) { if (price < limits.cheapBelow) cheap++; else if (price >= limits.expensiveFrom) expensive++; }
  return { cheap, expensive, normal: hours.length - cheap - expensive };
}

// "9 timer", "1 time": correct Danish singular and plural.
export const hoursText = (count: number) => `${count} ${count === 1 ? 'time' : 'timer'}`;
