import {timingSafeEqual} from 'node:crypto';
import {createSupabaseContext} from '@supabase/server';
import {createAdminClient} from '@supabase/server/core';
import {meteringPointGridDetails, meteringPointReadings} from './eloverblik-third-party.mjs';
import {danishDate, meterReadings} from './consumption-data.mjs';
import {latestCompleteUsage, dailyUsageMessage} from './daily-usage-notification.mjs';

const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value);
const tokenValid = value => typeof value === 'string' && /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{16,200}\]$/.test(value);
const checked = async query => { const {data, error} = await query; if (error) throw Error('database'); return data; };
const failure = (status, error) => ({status, body: {error}});

export async function dailyUsageResponse(request, body, deps = {}) {
  const env = deps.env ?? process.env;
  if (request.method !== 'POST') return failure(405, 'Method not allowed');
  if (!request.headers.get('authorization')?.startsWith('Bearer ')) return failure(401, 'Log ind igen.');
  if (!env.SUPABASE_URL) return failure(503, 'Notifikationer er ikke konfigureret.');
  try {
    const {data: ctx, error} = await (deps.contextFactory ?? createSupabaseContext)(request, {auth: 'user', audience: 'authenticated', issuer: `${env.SUPABASE_URL.replace(/\/$/, '')}/auth/v1`});
    if (error || !ctx?.userClaims?.id) return failure(401, 'Log ind igen.');
    if (!tokenValid(body?.pushToken)) return failure(400, 'Ugyldig enhed.');
    const admin = ctx.supabaseAdmin, userId = ctx.userClaims.id;
    if (body.action === 'disable') {
      await checked(admin.from('daily_usage_subscriptions').update({enabled: false}).eq('push_token', body.pushToken).eq('user_id', userId));
      return {status: 200, body: {enabled: false}};
    }
    if (!uuid(body.householdId) || !['status', 'enable'].includes(body.action)) return failure(400, 'Ugyldig forespørgsel.');
    const member = await checked(ctx.supabase.from('household_members').select('household_id').eq('household_id', body.householdId).eq('user_id', userId).maybeSingle());
    if (!member) return failure(403, 'Du har ikke adgang til husstanden.');
    const previous = await checked(admin.from('daily_usage_subscriptions').select('id,enabled,user_id,household_id,meter_id,authorization_id,last_date').eq('push_token', body.pushToken).maybeSingle());
    if (body.action === 'status') return {status: 200, body: {enabled: !!previous?.enabled && previous.user_id === userId && previous.household_id === body.householdId}};
    const sessionId = ctx.jwtClaims?.session_id;
    if (!uuid(sessionId)) return failure(401, 'Log ind igen for at aktivere notifikationer.');
    const connection = await checked(admin.from('eloverblik_third_party_connections').select('authorization_id').eq('household_id', body.householdId).maybeSingle());
    if (!connection) return failure(409, 'Forbind Eloverblik først.');
    const meters = (await (deps.meters ?? meteringPointGridDetails)(connection.authorization_id, env, deps)).filter(m => m.typeOfMP === 'E17');
    if (meters.length !== 1) return failure(409, 'Dagligt forbrug kræver ét tilsluttet forbrugsmålepunkt.');
    const same = previous?.user_id === userId && previous?.household_id === body.householdId && previous?.meter_id === meters[0].meteringPointId && previous?.authorization_id === connection.authorization_id;
    // Preserve the cursor on repeated registration and token refreshes for this device.
    if (same) {
      // Do not write the cursor read above: a cron may have advanced it meanwhile.
      await checked(admin.from('daily_usage_subscriptions').update({enabled: true, session_id: sessionId}).eq('id', previous.id).eq('user_id', userId));
    } else {
      await checked(admin.from('daily_usage_subscriptions').upsert({push_token: body.pushToken, user_id: userId, session_id: sessionId, household_id: body.householdId, meter_id: meters[0].meteringPointId, authorization_id: connection.authorization_id, enabled: true, last_date: null}, {onConflict: 'push_token'}));
    }
    return {status: 200, body: {enabled: true}};
  } catch { return failure(503, 'Notifikationen kunne ikke gemmes. Prøv igen.'); }
}

async function expo(path, body, env, fetcher) {
  const response = await fetcher(`https://exp.host/--/api/v2/push/${path}`, {
    method: 'POST', headers: {'Content-Type': 'application/json', ...(env.EXPO_ACCESS_TOKEN ? {Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}`} : {})},
    body: JSON.stringify(body), signal: AbortSignal.timeout(8000), redirect: 'error',
  });
  if (!response.ok) throw Error('push service');
  const payload = await response.json();
  if (payload.errors?.length || !payload.data) throw Error('push service');
  return payload.data;
}

export async function runDailyUsage({admin, env = process.env, fetcher = fetch, now = Date.now(), readings = meteringPointReadings}) {
  const started = Date.now(), today = danishDate(new Date(now));
  const from = new Date(Date.parse(today + 'T12:00:00Z') - 7 * 86400000).toISOString().slice(0, 10);
  const counts = {checked: 0, accepted: 0, failed: 0};
  // Receipts confirm handoff to APNs/FCM, not that a person saw the notification.
  const pending = await checked(admin.from('daily_usage_deliveries').select('subscription_id,usage_date,ticket_id').eq('status', 'accepted').lt('created_at', new Date(now - 15 * 60000).toISOString()).limit(100));
  if (pending.length) {
    try {
    const receipts = await expo('getReceipts', {ids: pending.map(p => p.ticket_id)}, env, fetcher);
    for (const p of pending) {
      const receipt = receipts[p.ticket_id];
      if (!receipt) continue;
      await checked(admin.from('daily_usage_deliveries').update({status: receipt.status === 'ok' ? 'delivered' : 'failed'}).eq('subscription_id', p.subscription_id).eq('usage_date', p.usage_date));
      if (receipt.details?.error === 'DeviceNotRegistered') await checked(admin.from('daily_usage_subscriptions').update({enabled: false}).eq('id', p.subscription_id));
    }
    } catch { counts.failed++; }
  }
  const subscriptions = await checked(admin.from('daily_usage_subscriptions').select('*').eq('enabled', true).order('checked_at').limit(20));
  const cache = new Map();
  for (const sub of subscriptions) {
    if (Date.now() - started > 35000) break;
    await checked(admin.from('daily_usage_subscriptions').update({checked_at: new Date(now).toISOString()}).eq('id', sub.id));
    counts.checked++;
    try {
      const member = await checked(admin.from('household_members').select('household_id').eq('household_id', sub.household_id).eq('user_id', sub.user_id).maybeSingle());
      const connection = await checked(admin.from('eloverblik_third_party_connections').select('authorization_id').eq('household_id', sub.household_id).maybeSingle());
      if (!member || connection?.authorization_id !== sub.authorization_id) {
        await checked(admin.from('daily_usage_subscriptions').update({enabled: false}).eq('id', sub.id));
        continue;
      }
      const key = `${sub.household_id}:${sub.meter_id}`;
      if (!cache.has(key)) {
        const boundedFetch = (url, options = {}) => fetcher(url, {...options, signal: AbortSignal.timeout(Math.max(1, Math.min(8000, 48000 - (Date.now() - started))))});
        const payload = await readings(connection.authorization_id, sub.meter_id, from, today, 'Actual', env, {fetcher: boundedFetch});
        cache.set(key, latestCompleteUsage(meterReadings(payload, sub.meter_id, 'actual'), today));
      }
      const usage = cache.get(key);
      if (!usage || usage.date < from || (sub.last_date && usage.date <= sub.last_date)) continue;
      const claimed = await checked(admin.rpc('claim_daily_usage', {p_subscription: sub.id, p_date: usage.date}));
      if (!claimed) continue;
      // Reserve before crossing the external boundary. An ambiguous timeout is
      // never retried automatically: that could send the same private alert twice.
      const ticket = await expo('send', {to: sub.push_token, ...dailyUsageMessage(usage, sub)}, env, fetcher);
      await checked(admin.from('daily_usage_deliveries').update({status: ticket.status === 'ok' && ticket.id ? 'accepted' : 'failed', ticket_id: ticket.id ?? null}).eq('subscription_id', sub.id).eq('usage_date', usage.date));
      if (ticket.details?.error === 'DeviceNotRegistered') await checked(admin.from('daily_usage_subscriptions').update({enabled: false}).eq('id', sub.id));
      if (ticket.status === 'ok' && ticket.id) counts.accepted++; else counts.failed++;
    } catch { counts.failed++; }
  }
  return counts;
}

export async function dailyUsageCronResponse(request, deps = {}) {
  const env = deps.env ?? process.env, secret = env.CRON_SECRET;
  if (!secret || secret.length < 16) return failure(503, 'Jobnøgle mangler.');
  const actual = Buffer.from(request.headers.get('authorization') ?? ''), expected = Buffer.from(`Bearer ${secret}`);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return failure(401, 'Unauthorized');
  if (request.method !== 'GET') return failure(405, 'Method not allowed');
  try { return {status: 200, body: await runDailyUsage({...deps, env, admin: (deps.adminFactory ?? createAdminClient)()})}; }
  catch { return failure(503, 'Forbrugsnotifikationer kunne ikke behandles.'); }
}
