import { priceLevel, type PriceLimits } from './priceLimits';
import type { PricePoint } from '../prices';

// Price advice for the dashboard. Pure functions, so they can be tested without the app.
type Level = 'low' | 'medium' | 'high';
const zone = 'Europe/Copenhagen';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
const pad = (hour: number) => String(hour).padStart(2, '0');
const hourMs = 3600000;

// Hourly averages of published prices from the current hour and 24 hours ahead.
export function upcomingHours(points: PricePoint[], now: number) {
  const first = Math.floor(now / hourMs) * hourMs, sums = new Map<number, { total: number; count: number }>();
  for (const point of points) {
    const at = Math.floor(+point.startsAt / hourMs) * hourMs;
    if (point.forecast || at < first || at >= first + 24 * hourMs) continue;
    const entry = sums.get(at) ?? { total: 0, count: 0 };
    entry.total += point.totalOrePerKwh / 100; entry.count += 1; sums.set(at, entry);
  }
  return [...sums].sort((a, b) => a[0] - b[0]).map(([at, { total, count }]) => ({ at, price: total / count }));
}

// The cheapest block of whole hours, long enough for a wash or a car charge.
export function bestWindow(points: PricePoint[], now: number, length = 3) {
  const hours = upcomingHours(points, now);
  if (hours.length < length) return undefined;
  let best: { start: number; price: number } | undefined;
  for (let i = 0; i + length <= hours.length; i++) {
    const block = hours.slice(i, i + length);
    if (block.some((item, index) => index && item.at - block[index - 1]!.at !== hourMs)) continue;
    const price = block.reduce((sum, item) => sum + item.price, 0) / length;
    if (!best || price < best.price) best = { start: block[0]!.at, price };
  }
  const nowPrice = hours[0]!.price;
  return best && { ...best, end: best.start + length * hourMs, nowPrice, saving: nowPrice > 0 ? (nowPrice - best.price) / nowPrice : 0, startsNow: best.start <= now };
}

export function partOfDay(at: number, now: number) {
  const hour = Number(hourOf.format(at)), sameDay = dayKey.format(at) === dayKey.format(now);
  if (hour < 6) return 'i nat';
  if (!sameDay) return 'i morgen';
  return hour < 12 ? 'i formiddag' : hour < 18 ? 'i eftermiddag' : 'i aften';
}

// One decision used by both the header sentence and the "Bedste tid" card, so they never disagree.
// Only official prices are used; tomorrow's prices are normally published around 13:00.
export function priceAdvice(points: PricePoint[], now: number, limits: PriceLimits) {
  const window = bestWindow(points, now);
  if (!window) return undefined;
  const level = priceLevel(window.nowPrice, limits) as Level;
  const tomorrowKnown = upcomingHours(points, now).some(item => dayKey.format(item.at) !== dayKey.format(now));
  const tomorrowPending = !tomorrowKnown && Number(hourOf.format(now)) < 14;
  const kind = window.saving >= 0.1 && !window.startsNow ? 'wait' as const : level === 'low' ? 'now' as const : level === 'high' ? 'expensive' as const : 'normal' as const;
  return { kind, window, level, tomorrowPending };
}

// One friendly, useful sentence for the top of the dashboard.
export function dashboardMessage(points: PricePoint[], now: number, limits: PriceLimits) {
  const advice = priceAdvice(points, now, limits);
  if (!advice) return undefined;
  const later = advice.tomorrowPending ? ' Morgendagens priser kommer omkring kl. 13.' : '';
  if (advice.kind === 'wait') {
    const state = { low: 'Strømmen er billig', medium: 'Strømmen koster det normale', high: 'Strømmen er dyr' }[advice.level];
    return `${state} lige nu. Vent til kl. ${pad(Number(hourOf.format(advice.window.start)))} ${partOfDay(advice.window.start, now)}, så er den ${Math.round(advice.window.saving * 100)} % billigere.`;
  }
  if (advice.kind === 'now') return 'Strømmen er billig lige nu. Et godt tidspunkt til vask og opladning.';
  if (advice.kind === 'expensive') return `Strømmen er dyr resten af dagen. Vent med det, der kan vente.${later}`;
  return `Strømmen koster det normale, og billigere bliver det ikke de næste timer.${later}`;
}
