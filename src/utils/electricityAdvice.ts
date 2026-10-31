// Pure words for the El page, so the header sentence and the cards can never disagree.
// Within this share of a normal day we say "som en normal dag".
const SAME = 0.05;
// When the house uses this share of a normal day while nobody does anything, standby is worth a look.
export const HIGH_BASELINE_SHARE = 0.4;
// "Billige timer" are the cheapest quarter of each day, so even use over the day lands on 25 %.
export const EVEN_CHEAP_SHARE = 0.25;
// From this share the user already moves a fair part of the use to cheap hours.
export const GOOD_CHEAP_SHARE = 0.3;

export type Tone = 'low' | 'medium' | 'high';
export type Verdict = { text: string; tone: Tone | null; icon: 'arrow-up-right' | 'arrow-down-right' | 'check' };
export type ElectricityFacts = {
  // The last complete day and this month's average complete day.
  latest?: { date: string; kwh: number } | null;
  normalKwh?: number | null;
  baseline?: { watts: number; kwhPerDay: number } | null;
  cheapShare?: number | null;
  connected: boolean | null;
};

const number = (value: number, digits = 1) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: digits }).format(value);
const percent = (share: number) => `${Math.round(Math.abs(share) * 100)}${' '}%`;
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Copenhagen', year: 'numeric', month: '2-digit', day: '2-digit' });

export function dayName(date: string, now = Date.now()) {
  if (date === dayKey.format(now)) return 'I dag';
  if (date === dayKey.format(now - 86400000)) return 'I går';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

export function dayVerdict(kwh: number, normalKwh: number | null | undefined): Verdict | null {
  if (!normalKwh || normalKwh <= 0) return null;
  const change = (kwh - normalKwh) / normalKwh;
  if (Math.abs(change) <= SAME) return { text: 'Som en normal dag', tone: null, icon: 'check' };
  return change > 0 ? { text: `${percent(change)} over normalt`, tone: 'high', icon: 'arrow-up-right' }
    : { text: `${percent(change)} under normalt`, tone: 'low', icon: 'arrow-down-right' };
}

// Watts are rounded to tens, so the number does not pretend to be more exact than it is.
export const roundedWatts = (watts: number) => Math.max(10, Math.round(watts / 10) * 10);

export function baselineShare(baseline: ElectricityFacts['baseline'], normalKwh: number | null | undefined) {
  return baseline && normalKwh && normalKwh > 0 ? Math.min(1, baseline.kwhPerDay / normalKwh) : null;
}

export function baselineTip(share: number | null) {
  return share !== null && share >= HIGH_BASELINE_SHARE
    ? 'Det er en stor del af dit forbrug. Kig efter ting, der står på standby.'
    : 'Det er køleskab, router og ting på standby, der kører hele døgnet.';
}

export function cheapShareVerdict(share: number): Verdict | null {
  if (share >= GOOD_CHEAP_SHARE) return { text: 'Godt timet', tone: 'low', icon: 'check' };
  if (share < EVEN_CHEAP_SHARE - SAME) return { text: 'Kan flyttes', tone: null, icon: 'arrow-down-right' };
  return null;
}

// One or two short sentences: what happened, then one thing to do. Null while there is nothing to say yet.
export function electricityMessage(facts: ElectricityFacts, now = Date.now()) {
  const latest = facts.latest;
  if (!latest) return facts.connected === false ? 'Forbind Eloverblik, så holder vi øje med dit elforbrug for dig.' : null;
  const day = dayName(latest.date, now), kwh = `${number(latest.kwh)}${' '}kWh`;
  const verdict = dayVerdict(latest.kwh, facts.normalKwh);
  const first = !verdict ? `${day} brugte du ${kwh}.`
    : verdict.tone === null ? `${day} brugte du ${kwh}, som en helt normal dag.`
    : `${day} brugte du ${kwh}, ${verdict.text.replace(' over normalt', ' mere').replace(' under normalt', ' mindre')} end en normal dag.`;
  const share = baselineShare(facts.baseline, facts.normalKwh);
  const cheap = facts.cheapShare;
  const second = share !== null && share >= HIGH_BASELINE_SHARE ? `${percent(share)} af en normal dag går til grundforbrug. Sluk det, der står på standby.`
    : cheap != null && cheap < EVEN_CHEAP_SHARE - SAME ? 'Start vask og opvask i de billige timer, så bliver regningen mindre.'
    : cheap != null && cheap >= GOOD_CHEAP_SHARE ? 'Du bruger allerede meget strøm, når den er billig.'
    : '';
  return second ? `${first} ${second}` : first;
}

// A full electric kettle (1 litre from tap to boil) uses about 0.1 kWh.
export const KETTLE_KWH = 0.1;
