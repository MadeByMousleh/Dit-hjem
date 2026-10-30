import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {priceLevel,priceDay,priceDays,forecastHours,midnight,nextDate} from '../public/landing/prices.mjs';
import {pricePageSelection,publicPricePage} from '../src/services/public-price-page.mjs';
const now=Date.parse('2026-10-28T10:00:00Z');
const published=day=>({supplier:{id:'n1_c'},points:Array.from({length:(midnight(nextDate(day))-midnight(day))/900000},(_,i)=>({startsAt:new Date(midnight(day)+i*900000).toISOString(),totalOrePerKwh:100+i}))});
const prediction=(day,at=now)=>({source:{id:'elpriser-v1'},generatedAt:new Date(at).toISOString(),points:Array.from({length:(midnight(nextDate(day))-midnight(day))/3600000},(_,i)=>({startsAt:new Date(midnight(day)+i*3600000).toISOString(),totalOrePerKwh:[100,170,250,-20][i%4],forecast:true,intervalMinutes:60,forecastProvisional:true}))});
assert.deepEqual([-1,0,149.99,150,199.99,200].map(priceLevel),['negative','low','low','medium','medium','high']);
for(const [day,count]of [['2026-03-29',23],['2026-10-25',25],['2026-10-30',24]]){
 const at=midnight(day)-3600000,body=prediction(day,at);assert.equal(forecastHours(body,day,at).length,count);
 const view=priceDay({points:[]},body,day,at);assert.equal(view.hours.length,count);assert.equal(view.points.length,count);assert(view.forecast);assert(view.provisional);assert.equal(view.summary.cheapest.value,-20);
}
assert.equal(priceDay(published('2026-10-28'),prediction('2026-10-28'),'2026-10-28',now).forecast,false);
for(const bad of [{...prediction('2026-10-30'),generatedAt:'2020-01-01T00:00:00Z'},{...prediction('2026-10-30'),points:prediction('2026-10-30').points.slice(1)},{...prediction('2026-10-30'),points:[...prediction('2026-10-30').points,prediction('2026-10-30').points[0]]}])assert.throws(()=>forecastHours(bad,'2026-10-30',now));
const days=priceDays(published('2026-10-28'),prediction('2026-10-30'),now);assert.equal(days.length,7);assert.equal(days[0].kind,'Offentliggjort');assert.equal(days[1].kind,'Afventer');assert.equal(days[2].kind,'Prognose');assert.equal(days[6].date,'2026-11-03');
assert.equal(pricePageSelection({day:'2026-11-03'},now).day,'2026-11-03');for(const day of ['2026-11-04','2026-10-27','invalid'])assert.throws(()=>pricePageSelection({day},now));
const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},status(code){this.statusCode=code;return this;},send(body){this.body=body;return this;}});
const opts={now:()=>now,getPrices:async()=>published('2026-10-28'),getForecast:async()=>prediction('2026-10-30')};
let r=response();await publicPricePage({query:{day:'2026-10-30'}},r,opts);assert.equal(r.statusCode,200);assert.equal((r.body.match(/class="price-bar"/g)||[]).length,24);assert.equal((r.body.match(/<tr><td>/g)||[]).length,24);assert.equal((r.body.match(/data-forecast="true" data-at/g)||[]).length,24);assert.match(r.body,/Under indkøring/);assert.match(r.body,/id="price-average"[^>]*>Ca\./);assert.match(r.body,/Elpriser.dk/);assert.match(r.body,/ECMWF/);assert.match(r.body,/CC BY 4.0/);for(const level of ['low','medium','high','negative'])assert(r.body.includes('data-level="'+level+'"'));
r=response();await publicPricePage({query:{}},r,{...opts,getForecast:async()=>{throw Error('secret failure');}});assert.equal(r.statusCode,200);assert.equal((r.body.match(/<tr><td>/g)||[]).length,96);assert.match(r.body,/Prognosen er midlertidigt utilgængelig/);assert(!r.body.includes('secret failure'));
r=response();await publicPricePage({query:{day:'2026-10-30'}},r,{...opts,getForecast:async()=>{throw Error('unavailable');}});assert.equal(r.statusCode,200);assert.equal((r.body.match(/<tr><td>/g)||[]).length,0);assert.match(r.body,/endnu ikke/);
console.log('PASS: app color limits, hourly forecasts, official-price priority, 23/24/25 hours, bounded seven-day selection, SSR estimates/attribution, malformed data and independent forecast failure.');
