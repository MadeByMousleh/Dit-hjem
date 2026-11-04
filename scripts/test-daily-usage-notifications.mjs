import assert from 'node:assert/strict';
import {latestCompleteUsage, dailyUsageMessage} from '../src/services/daily-usage-notification.mjs';
import {dailyUsageResponse, dailyUsageCronResponse, runDailyUsage} from '../src/services/daily-usage-server.mjs';
import {expectedIntervals, advance} from '../src/services/consumption-data.mjs';

const user = '11111111-1111-4111-8111-111111111111', home = '22222222-2222-4222-8222-222222222222', session = '33333333-3333-4333-8333-333333333333';
const token = 'ExpoPushToken[synthetic_device_123456]', meter = '571313100000000001';
const now = Date.parse('2026-11-04T12:00:00Z');
const dayRows = (date, kwh = 0.25) => expectedIntervals(date, advance(date, 'day'), 'quarter').map(r => ({...r, kwh}));
for (const [date, intervals] of [['2026-03-29', 92], ['2026-10-25', 100], ['2026-11-03', 96]]) {
  const rows = dayRows(date);
  assert.equal(rows.length, intervals);
  assert.deepEqual(latestCompleteUsage(rows, '2026-11-04'), {date, kwh: intervals / 4});
  assert.equal(latestCompleteUsage(rows.slice(1), '2026-11-04'), null);
  assert.equal(latestCompleteUsage([...rows, rows[0]], '2026-11-04'), null);
}
assert.equal(latestCompleteUsage(dayRows('2026-11-04'), '2026-11-04'), null);
assert.equal(latestCompleteUsage(dayRows('2026-11-03', null), '2026-11-04'), null);
assert.equal(latestCompleteUsage(dayRows('2026-11-03', NaN), '2026-11-04'), null);
assert.equal(latestCompleteUsage(dayRows('2026-11-03', -1), '2026-11-04'), null);
assert.deepEqual(latestCompleteUsage(dayRows('2026-11-03', 0), '2026-11-04'), {date: '2026-11-03', kwh: 0});
assert.equal(latestCompleteUsage([...dayRows('2026-11-02'), ...dayRows('2026-11-03').slice(1)], '2026-11-04').date, '2026-11-02');
const message = dailyUsageMessage({date: '2026-11-02', kwh: 12.35}, {user_id: user, household_id: home});
assert.match(message.body, /2. november 2026.*12,35 kWh/);
assert(!message.body.includes('går'));
assert.equal(message.data.householdId, home);

function database() {
  const state = {members: [{household_id: home, user_id: user}], connections: [{household_id: home, authorization_id: 'synthetic-grant'}], subscriptions: [], deliveries: [], sessionActive: true};
  const tables = {household_members: 'members', eloverblik_third_party_connections: 'connections', daily_usage_subscriptions: 'subscriptions', daily_usage_deliveries: 'deliveries'};
  const admin = {
    from(table) {
      const key = tables[table]; assert(key, table);
      let filters = [], action = 'select', values, single = false, limit = Infinity, order;
      const q = {
        select() {return q;}, eq(k,v) {filters.push(r => r[k] === v);return q;}, lt(k,v) {filters.push(r => r[k] < v);return q;},
        order(k) {order=k;return q;}, limit(n) {limit=n;return q;}, maybeSingle() {single=true;return q;},
        update(v) {action='update';values=v;return q;}, upsert(v) {action='upsert';values=v;return q;},
        then(resolve, reject) {return Promise.resolve().then(() => {
          let rows = state[key].filter(r => filters.every(f => f(r)));
          if (order) rows.sort((a,b) => String(a[order]).localeCompare(String(b[order])));
          rows = rows.slice(0, limit);
          if (action === 'update') rows.forEach(r => Object.assign(r, values));
          if (action === 'upsert') {
            const old = state[key].find(r => r.push_token === values.push_token);
            if (old) Object.assign(old, values);
            else state[key].push({id: 'sub-1', checked_at: '1970', ...values});
          }
          return {data: single ? rows[0] ?? null : rows.map(r=>({...r})), error: null};
        }).then(resolve, reject);},
      }; return q;
    },
    async rpc(name, args) {
      assert.equal(name, 'claim_daily_usage');
      const sub = state.subscriptions.find(s => s.id === args.p_subscription);
      if (!state.sessionActive || !sub?.enabled || sub.last_date >= args.p_date || state.deliveries.some(d => d.subscription_id === sub.id && d.usage_date === args.p_date)) return {data: false};
      state.deliveries.push({subscription_id: sub.id, usage_date: args.p_date, status: 'claimed', created_at: new Date(now).toISOString()});
      sub.last_date = args.p_date;
      return {data: true};
    },
  };
  return {state, admin};
}
const request = new Request('https://example.invalid/api/eloverblik/usage', {method: 'POST', headers: {Authorization: 'Bearer fixture'}});
const db = database();
const env = {SUPABASE_URL: 'https://example.invalid', CRON_SECRET: 'synthetic-cron-secret'};
const deps = {env, contextFactory: async () => ({data: {supabase: db.admin, supabaseAdmin: db.admin, userClaims: {id: user}, jwtClaims: {session_id: session}}}), meters: async () => [{meteringPointId: meter, typeOfMP: 'E17'}]};
const body = {action: 'enable', pushToken: token, householdId: home};
assert.equal((await dailyUsageResponse(new Request(request.url, {method:'POST'}), body, deps)).status, 401);
assert.equal((await dailyUsageResponse(request, {...body, pushToken: 'bad'}, deps)).status, 400);
db.state.members = [];
assert.equal((await dailyUsageResponse(request, body, deps)).status, 403);
db.state.members = [{household_id: home, user_id: user}];
assert.equal((await dailyUsageResponse(request, body, {...deps, meters: async()=>[]})).status, 409);
assert.equal((await dailyUsageResponse(request, body, {...deps, meters: async()=>[{meteringPointId: meter, typeOfMP:'E18'}]})).status, 409);
assert.equal((await dailyUsageResponse(request, body, {...deps, meters: async()=>[{meteringPointId:meter,typeOfMP:'E17'},{meteringPointId:meter,typeOfMP:'E17'}]})).status, 409);
assert.equal((await dailyUsageResponse(request, body, deps)).status, 200);
assert.equal(db.state.subscriptions[0].user_id, user);
assert.equal(db.state.subscriptions[0].session_id, session);
assert.equal((await dailyUsageResponse(request, {...body, action:'status'}, deps)).body.enabled, true);

const payload = (date = '2026-11-03', count = 96, value = 0.25) => ({result: [{success: true, MyEnergyData_MarketDocument: {TimeSeries: [{businessType:'A04', 'measurement_Unit.name':'KWH', Period:[{resolution:'PT15M', timeInterval:{start:dayRows(date)[0].starts_at}, Point:Array.from({length:count},(_,i)=>({position:i+1,'out_Quantity.quantity':value,'out_Quantity.quality':'A01'}))}]}]}}]});
let sends = 0;
const runDeps = {admin:db.admin, env, now, readings:async()=>payload(), fetcher:async(url, opts)=>{
  assert(url.endsWith('/send')); const msg=JSON.parse(opts.body); assert.equal(msg.to,token); assert.equal(msg.data.date,'2026-11-03'); sends++; return {ok:true,json:async()=>({data:{status:'ok',id:'ticket-1'}})};
}};
// Actual source responses can omit meter IDs; the single authorized meter request remains bound.
await Promise.all([runDailyUsage(runDeps), runDailyUsage(runDeps)]);
assert.equal(sends, 1, 'overlapping cron calls send once');
assert.equal(db.state.deliveries[0].status, 'accepted');
await runDailyUsage(runDeps); assert.equal(sends, 1, 'repeat date does not send');
await dailyUsageResponse(request, body, deps); assert.equal(db.state.subscriptions[0].last_date, '2026-11-03', 'registration preserves cursor');
await dailyUsageResponse(request, {...body, action:'disable'}, deps);
assert.equal(db.state.subscriptions[0].enabled, false);

for (const scenario of ['partial', 'missing', 'revoked', 'removed-member', 'changed-grant', 'timeout']) {
  const fresh=database();
  fresh.state.subscriptions.push({...db.state.subscriptions[0], enabled:true, last_date:null});
  if(scenario==='revoked') fresh.state.sessionActive=false;
  if(scenario==='removed-member') fresh.state.members=[];
  if(scenario==='changed-grant') fresh.state.connections[0].authorization_id='different';
  let attempts=0;
  const d={...runDeps,admin:fresh.admin,readings:async()=>scenario==='partial'?payload(undefined,95):scenario==='missing'?payload(undefined,96,null):payload(),fetcher:async()=>{attempts++;throw Error('ambiguous network timeout');}};
  await runDailyUsage(d); await runDailyUsage(d);
  assert.equal(attempts,scenario==='timeout'?1:0,scenario);
}
db.state.deliveries[0].created_at='2026-11-03T12:00:00Z';
db.state.subscriptions[0].enabled=true;
await runDailyUsage({...runDeps,fetcher:async url=>{assert(url.endsWith('/getReceipts'));return {ok:true,json:async()=>({data:{'ticket-1':{status:'error',details:{error:'DeviceNotRegistered'}}}})};}});
assert.equal(db.state.subscriptions[0].enabled,false);
assert.equal(db.state.deliveries[0].status,'failed');
assert.equal((await dailyUsageCronResponse(new Request(request.url),{env})).status,401);
assert.equal((await dailyUsageCronResponse(new Request(request.url,{method:'POST',headers:{Authorization:`Bearer ${env.CRON_SECRET}`}}),{env})).status,405);
console.log('PASS complete days, DST, zero/missing data, delayed dates, auth, membership, opt-in, overlapping jobs, cursor, revocation, receipt cleanup and ambiguous timeout deduplication');
