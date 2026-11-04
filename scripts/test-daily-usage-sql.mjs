// Isolated PostgreSQL engine; never connects to a hosted project.
// node scripts/test-daily-usage-sql.mjs <path-to-pglite/dist/index.js>
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {PGlite} = await import(pathToFileURL(resolve(process.argv[2])).href);
const db = new PGlite();
await db.exec(`
  create role anon; create role authenticated; create role service_role;
  create schema auth;
  create table auth.users(id uuid primary key);
  create table auth.sessions(id uuid primary key, user_id uuid references auth.users, not_after timestamptz);
  create table public.households(id uuid primary key);
  create table public.household_members(household_id uuid, user_id uuid);
  create table public.eloverblik_third_party_connections(household_id uuid, authorization_id text);
`);
await db.exec(await readFile('supabase/migrations/202611040001_daily_usage_notifications.sql', 'utf8'));
const user='11111111-1111-4111-8111-111111111111', home='22222222-2222-4222-8222-222222222222', session='33333333-3333-4333-8333-333333333333', sub='44444444-4444-4444-8444-444444444444';
await db.exec(`
  insert into auth.users values('${user}');
  insert into auth.sessions values('${session}','${user}',null);
  insert into public.households values('${home}');
  insert into public.household_members values('${home}','${user}');
  insert into public.eloverblik_third_party_connections values('${home}','grant');
  insert into public.daily_usage_subscriptions(id,push_token,user_id,session_id,household_id,meter_id,authorization_id)
  values('${sub}','ExpoPushToken[synthetic_device_123456]','${user}','${session}','${home}','571313100000000001','grant');
`);
const claim = async (date="(now() at time zone 'Europe/Copenhagen')::date - 1") => (await db.query(`select public.claim_daily_usage('${sub}',${date}) as ok`)).rows[0].ok;
for (const role of ['anon','authenticated']) {
  await db.exec(`set role ${role}`);
  await assert.rejects(db.query('select * from public.daily_usage_subscriptions'), /permission denied/);
  await assert.rejects(claim(), /permission denied/);
  await db.exec('reset role');
}
assert.equal(await claim('null'),false);
assert.equal(await claim("(now() at time zone 'Europe/Copenhagen')::date"),false);
await db.exec(`update public.daily_usage_subscriptions set enabled=false`);
assert.equal(await claim(),false);
await db.exec(`update public.daily_usage_subscriptions set enabled=true; delete from public.household_members`);
assert.equal(await claim(),false);
await db.exec(`insert into public.household_members values('${home}','${user}'); update public.eloverblik_third_party_connections set authorization_id='changed'`);
assert.equal(await claim(),false);
await db.exec(`update public.eloverblik_third_party_connections set authorization_id='grant'; update auth.sessions set not_after=now()-interval '1 hour'`);
assert.equal(await claim(),false);
await db.exec(`update auth.sessions set not_after=null; set role service_role`);
assert.equal(await claim(),true);
assert.equal(await claim(),false);
await db.exec('reset role');
assert.equal((await db.query('select count(*)::int as n from public.daily_usage_deliveries')).rows[0].n,1);
await db.exec(`delete from auth.sessions where id='${session}'`);
assert.equal((await db.query('select count(*)::int as n from public.daily_usage_subscriptions')).rows[0].n,0);
assert.equal((await db.query('select count(*)::int as n from public.daily_usage_deliveries')).rows[0].n,0);
await db.close();
console.log('PASS PostgreSQL migration, role isolation, atomic claims, membership, grant/session revocation, date guards, and cascade cleanup');
