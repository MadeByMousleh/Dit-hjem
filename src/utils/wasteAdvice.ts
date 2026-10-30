import type { WasteEvent } from '../waste';

// Pure words for the waste page. Providers send raw container names such as
// "Rest, 770L, 1xuge, erhverv"; the page shows "Restaffald" and "770 L, hver uge".
const zone = 'Europe/Copenhagen';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const DAY = 86400000;

const parts: [RegExp, string][] = [
  [/\bpapir/, 'papir'], [/\bpap\b/, 'pap'], [/\bglas/, 'glas'], [/\bmetal/, 'metal'], [/\bplast/, 'plast'],
  [/karton/, 'drikkekartoner'], [/\bmad|\bbio/, 'madaffald'], [/\brest|dagrenovation/, 'restaffald'],
];
const capital = (text: string) => text ? text[0]!.toUpperCase() + text.slice(1) : text;
export function joinWords(words: string[]) {
  return words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} og ${words[words.length - 1]}`;
}

export function wasteName(title: string): string {
  const lower = title.toLowerCase();
  if (lower.includes('farlig')) return 'Farligt affald';
  if (lower.includes('tekstil')) return 'Tekstiler';
  if (lower.includes('have')) return 'Haveaffald';
  if (lower.includes('storskrald')) return 'Storskrald';
  const found = parts.filter(([pattern]) => pattern.test(lower)).map(([, word]) => word);
  if (found.includes('restaffald') && found.includes('madaffald')) return capital(joinWords(['rest- og madaffald', ...found.filter(word => word !== 'restaffald' && word !== 'madaffald')]));
  if (found.length) return capital(joinWords(found));
  const first = title.split(',')[0]!.trim();
  return first ? capital(first) : 'Affald';
}

// Size and how often, when the provider puts it in the name. Nothing is guessed.
export function wasteDetail(title: string): string {
  const lower = title.toLowerCase(), detail: string[] = [];
  const size = /(\d+)\s*l\b/.exec(lower);
  if (size) detail.push(`${size[1]} L`);
  const perWeek = /(\d+)\s*x\s*uge/.exec(lower), weeks = /(\d+)\s*uge/.exec(lower), days = /(\d+)\s*dag/.exec(lower);
  if (perWeek) detail.push(perWeek[1] === '1' ? 'hver uge' : `${perWeek[1]} gange om ugen`);
  else if (weeks) detail.push(weeks[1] === '1' ? 'hver uge' : `hver ${weeks[1]}. uge`);
  else if (days) detail.push(`hver ${days[1]}. dag`);
  return detail.join(', ');
}

export type WasteDay = { date: string; days: number; items: { name: string; detail: string }[] };

// One row per collection day, the same container type only once per day.
export function wasteDays(events: WasteEvent[], now = Date.now()): WasteDay[] {
  const today = dayKey.format(now), groups = new Map<string, WasteDay>();
  for (const event of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    if (event.date < today) continue;
    const group = groups.get(event.date) ?? { date: event.date, days: Math.round((Date.parse(`${event.date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / DAY), items: [] };
    const item = { name: wasteName(event.title), detail: wasteDetail(event.title) };
    if (!group.items.some(existing => existing.name === item.name && existing.detail === item.detail)) group.items.push(item);
    groups.set(event.date, group);
  }
  return [...groups.values()];
}

const weekday = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('da-DK', { weekday: 'long', timeZone: 'UTC' });
export const longDate = (date: string) => capital(new Date(`${date}T12:00:00Z`).toLocaleDateString('da-DK', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }));

// "I dag", "I morgen", "Onsdag" this week, otherwise "Om 12 dage".
export function whenText(day: WasteDay): string {
  if (day.days === 0) return 'I dag';
  if (day.days === 1) return 'I morgen';
  if (day.days < 7) return capital(weekday(day.date));
  return `Om ${day.days} dage`;
}

const names = (day: WasteDay) => capital(joinWords([...new Set(day.items.map(item => item.name))].map((name, index) => index ? name.toLowerCase() : name)));

// One short sentence: what happens next, and what to do about it.
export function wasteMessage(days: WasteDay[]): string | undefined {
  const next = days[0];
  if (!next) return undefined;
  if (next.days === 0) return `${names(next)} bliver hentet i dag. Sørg for at spanden er til at komme til.`;
  if (next.days === 1) return `${names(next)} bliver hentet i morgen. Sørg for at spanden er til at komme til i morgen tidlig.`;
  if (next.days < 7) return `Næste tømning er på ${weekday(next.date)}. Du skal ikke gøre noget endnu.`;
  return `Ingen tømning den næste uge. Den næste er ${weekday(next.date)} ${new Date(`${next.date}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', timeZone: 'UTC' })}.`;
}

// Words for the reminder choice, with correct Danish singular and plural.
export function reminderText(preference: { enabled: boolean; amount: number; unit: 'hours' | 'days' }): string {
  if (!preference.enabled) return 'Slået fra';
  if (preference.unit === 'days') return preference.amount === 1 ? 'Dagen før kl. 07' : `${preference.amount} dage før kl. 07`;
  return `${preference.amount} ${preference.amount === 1 ? 'time' : 'timer'} før kl. 07`;
}
