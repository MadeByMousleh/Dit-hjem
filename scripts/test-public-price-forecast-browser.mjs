import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createPublicSiteServer} from './preview-public-site.mjs';
import {publicPricePage} from '../src/services/public-price-page.mjs';
import {midnight,nextDate} from '../public/landing/prices.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE??'node_modules/playwright/index.mjs')).href);
const now=Date.parse('2026-10-28T10:00:00Z'),errors=[],requests=[];
const published=id=>({supplier:{id},points:['2026-10-28','2026-10-29'].flatMap(day=>Array.from({length:96},(_,i)=>({startsAt:new Date(midnight(day)+i*900000).toISOString(),totalOrePerKwh:100+i})))});
const prediction=()=>({source:{id:'elpriser-v1'},generatedAt:new Date(now).toISOString(),points:Array.from({length:6},(_,day)=>Array.from({length:24},(_,hour)=>({startsAt:new Date(midnight('2026-10-29')+(day*24+hour)*3600000).toISOString(),totalOrePerKwh:[100,170,250,-20][hour%4],forecast:true,intervalMinutes:60,forecastProvisional:true}))).flat()});
const server=await createPublicSiteServer({servePricePage:(req,res)=>publicPricePage({query:Object.fromEntries(new URL(req.url,'http://localhost').searchParams)},{setHeader:(k,v)=>res.setHeader(k,v),status(code){res.statusCode=code;return this;},send(body){res.end(body);}},{now:()=>now,getPrices:async q=>published(q.supplierId),getForecast:async()=>prediction()})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??undefined,headless:true});let mode='ok',release;
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await page.clock.install({time:new Date(now)});page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/api/grid/lookup?*',async route=>{
  const q=new URL(route.request().url()).searchParams,op=q.get('operation');requests.push(op);
  if(op==='suppliers')return route.fulfill({json:{suppliers:[{id:'n1_c',name:'N1',area:'DK1'},{id:'radius_c',name:'Radius',area:'DK2'}]}});
  if(op==='prices')return route.fulfill({json:published(q.get('supplierId'))});
  if(!release)await new Promise(r=>{release=r;});
  if(mode==='error')return route.fulfill({status:503,json:{error:'Unavailable'}});
  const body=prediction();if(mode==='stale')body.generatedAt='2020-01-01T00:00:00Z';return route.fulfill({json:body});
 });
 await page.goto(origin+'/elpriser.html');await page.locator('#price-results:visible').waitFor();assert.equal(await page.locator('.price-bar').count(),24);assert.equal(await page.locator('#price-table-body tr').count(),96);assert.equal(await page.locator('[data-price-page]').getAttribute('data-forecast-state'),'loading');
 while(!release)await new Promise(r=>setTimeout(r,10));release();await page.locator('[data-forecast-state=ready]').waitFor();
 assert.equal(await page.locator('.price-days button').count(),7);assert.equal(await page.locator('.price-days button[data-kind=Prognose]').count(),5);
 await page.getByRole('button',{name:'I morgen',exact:true}).click();assert.equal(await page.locator('.price-bar[data-forecast=true]').count(),0);assert.match(await page.locator('#price-kind').textContent(),/Offentliggjort/);
 const before=requests.length;await page.locator('[data-price-day="2026-10-30"]').click();assert.equal(await page.locator('.price-bar[data-forecast=true]').count(),24);assert.equal(await page.locator('#price-table-body tr').count(),24);assert.match(await page.locator('#price-average').textContent(),/^Ca\./);assert.match(await page.locator('#price-kind').textContent(),/Under indkøring/);
 for(const level of ['low','medium','high','negative'])assert.equal(await page.locator('.price-bar[data-level='+level+']').count(),6);
 assert.match(await page.locator('.price-bar i').first().evaluate(e=>getComputedStyle(e).backgroundImage),/repeating-linear-gradient/);
 await page.locator('#price-chart').scrollIntoViewIfNeeded();let rect=await page.locator('.price-bar').nth(2).boundingBox();await page.mouse.move(rect.x+rect.width/2,rect.y+30);assert.match(await page.locator('[data-tooltip-kind]').textContent(),/Prognose.*Ca\./);assert.equal(await page.locator('[data-tooltip-price]').textContent(),'2,50');
 await page.locator('[data-price-day="2026-11-03"]').click();assert.match(await page.locator('#price-date').textContent(),/3\. november/);assert.equal(requests.length,before,'Day changes use already loaded data');
 await mkdir('.tmp/huslyg-public-forecast',{recursive:true});await page.locator('.price-panel').screenshot({path:'.tmp/huslyg-public-forecast/desktop.png'});
 for(const width of [320,390,768,1440]){await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow '+width);}
 await page.setViewportSize({width:390,height:844});await page.locator('.price-panel').screenshot({path:'.tmp/huslyg-public-forecast/mobile.png'});
 mode='stale';await page.getByRole('button',{name:'I dag',exact:true}).click();await page.locator('#price-area').selectOption('DK2');await page.locator('[data-forecast-state=failed]').waitFor();assert(await page.locator('#price-results').isVisible());assert.match(await page.locator('#price-forecast-status').textContent(),/utilgængelig/);await page.locator('[data-price-day="2026-10-30"]').click();assert(await page.locator('#price-results').isHidden());assert.equal(await page.locator('#price-tooltip').isVisible(),false);
 const noJS=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}}),fallback=await noJS.newPage();const response=await fallback.goto(origin+'/elpriser.html?day=2026-10-30');assert.equal(response.status(),200);assert.equal(await fallback.locator('.price-bar[data-forecast=true]').count(),24);assert.equal(await fallback.locator('#price-table-body tr').count(),24);await fallback.getByRole('button',{name:'I morgen',exact:true}).click();assert.equal(await fallback.locator('.price-bar[data-forecast=true]').count(),0);assert.equal(await fallback.locator('#price-table-body tr').count(),96);await noJS.close();
 assert.deepEqual(errors,[]);console.log('PASS: seven day buttons, instant cached day selection, app colors, striped/Ca. estimates, official priority, published prices before forecast loads, stale-forecast fallback, no-JS forms and 320/390/768/1440px layouts.');
}finally{release?.();await browser.close();await new Promise(r=>server.close(r));}
