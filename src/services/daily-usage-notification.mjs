import {advance, danishDate, midnight} from './consumption-data.mjs';

// Only contiguous, finite readings covering a whole Danish calendar day qualify.
// Midnight boundaries account for the 23/25-hour daylight-saving days.
export function latestCompleteUsage(rows, today = danishDate()) {
  const days = new Map();
  for (const row of rows) {
    const day = danishDate(new Date(row.starts_at));
    if (day >= today) continue;
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(row);
  }
  for (const day of [...days.keys()].sort().reverse()) {
    let cursor = midnight(day), total = 0, valid = true;
    const end = midnight(advance(day, 'day'));
    for (const row of days.get(day).sort((a, b) => a.starts_at.localeCompare(b.starts_at))) {
      if (row.starts_at !== cursor || row.ends_at <= cursor || row.ends_at > end || !Number.isFinite(row.kwh) || row.kwh < 0) { valid = false; break; }
      total += row.kwh;
      cursor = row.ends_at;
    }
    if (valid && cursor === end) return {date: day, kwh: total};
  }
  return null;
}

export function dailyUsageMessage(usage, owner) {
  const date = new Date(usage.date + 'T12:00:00Z').toLocaleDateString('da-DK', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Copenhagen'});
  return {
    title: 'Dit elforbrug er klar',
    body: `Den ${date} brugte du ${usage.kwh.toLocaleString('da-DK', {maximumFractionDigits: 2})} kWh.`,
    data: {kind: 'daily-usage', userId: owner.user_id, householdId: owner.household_id, date: usage.date},
    sound: 'default', channelId: 'daily-usage', ttl: 3600,
  };
}
