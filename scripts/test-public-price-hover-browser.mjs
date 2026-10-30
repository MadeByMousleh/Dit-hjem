import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {createPublicSiteServer} from './preview-public-site.mjs';
import {publicPricePage} from '../src/services/public-price-page.mjs';
import {midnight} from '../public/landing/prices.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE??'node_modules/playwright/index.mjs')).href);
const now=Date.parse('2026-10-28T10:00:00Z');
const suppliers=[{id:'n1_c',name:'N1',area:'DK1'},{id:'radius_c',name:'Radius',area:'DK2'}];
const fixture=id=>({supplier:{id},points:Array.from({length:96},(_,i)=>({startsAt:new Date(midnight('2026-10-28')+i*900000).toISOString(),totalOrePerKwh:i>=8&&i<12?-20:i>=12&&i<16?0:120+i}))});
const server=await createPublicSiteServer({servePricePage:(req,res)=>publicPricePage({query:Object.fromEntries(new URL(req.url,'http://localhost').searchParams)},{setHeader:(k,v)=>res.setHeader(k,v),status(code){res.statusCode=code;return this;},send(body){res.end(body);}},{getForecast:async()=>null,getPrices:async q=>fixture(q.supplierId),now:()=>now})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??undefined,headless:true});
let fail=false;const errors=[];
async function setup(page){
 page.on('pageerror',e=>errors.push(e.message));await page.clock.install({time:new Date(now)});
 await page.route('**/api/grid/lookup?*',route=>{
  const q=new URL(route.request().url()).searchParams;
  return route.fulfill(q.get('operation')==='suppliers'?{json:{suppliers}}:fail?{status:503,json:{error:'Unavailable'}}:{json:fixture(q.get('supplierId'))});
 });
 await page.goto(origin+'/elpriser.html');await page.locator('[data-price-page][aria-busy="false"]').waitFor();await page.locator('#price-results:visible').waitFor();
}
try{
 const page=await browser.newPage({viewport:{width:1440,height:1000}});await setup(page);
 const chart=page.locator('#price-chart'),bars=chart.locator('.price-bar'),tooltip=page.locator('#price-tooltip');
 assert.equal(await bars.count(),24);await chart.scrollIntoViewIfNeeded();
 async function hover(index){const r=await bars.nth(index).boundingBox();await page.mouse.move(r.x+r.width/2,r.y+40);await tooltip.waitFor({state:'visible'});assert.equal(await chart.locator('.is-selected').count(),1);assert.equal(await bars.nth(index).getAttribute('class'),'price-bar is-selected');}
 await hover(0);assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'1,22');assert.match(await tooltip.locator('[data-tooltip-time]').textContent(),/00[.:]00.*01[.:]00/);
 await hover(2);assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'-0,20');
 await hover(3);assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'0,00');
 await hover(23);assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'2,14');
 let r=await tooltip.boundingBox();assert(r.x>=0&&r.x+r.width<=1440);
 await page.mouse.move(5,5);assert(await tooltip.isHidden());
 await chart.focus();await page.keyboard.press('Home');assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'1,22');await page.keyboard.press('ArrowRight');assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'1,26');await page.keyboard.press('End');assert.equal(await tooltip.locator('[data-tooltip-price]').textContent(),'2,14');await page.keyboard.press('Escape');assert(await tooltip.isHidden());
 await hover(2);await page.locator('#price-area').selectOption('DK2');await page.waitForFunction(()=>document.querySelector('#price-status').textContent.includes('Radius'));assert(await tooltip.isHidden());assert.equal(await chart.locator('.is-selected').count(),0);
 await chart.scrollIntoViewIfNeeded();await hover(2);await mkdir('.tmp/huslyg-price-hover',{recursive:true});await page.locator('.price-chart-wrap').screenshot({path:'.tmp/huslyg-price-hover/desktop.png'});
 fail=true;await page.getByRole('button',{name:'I morgen',exact:true}).click();await page.locator('#price-retry:visible').waitFor();assert(await tooltip.isHidden());assert(await page.locator('#price-results').isHidden());fail=false;
 await page.goto(origin+'/');
 for(const width of [780,820,900,1024,1180,1440]){
  await page.setViewportSize({width,height:1000});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Landing overflow '+width);
  if(width>780){const header=await page.locator('.header').boundingBox(),nav=await page.locator('#navigation').boundingBox(),brand=await page.locator('.header .brand').boundingBox();assert(nav.x>=brand.x+brand.width,'Header overlap '+width);assert(nav.x+nav.width<=header.x+header.width+1,'Header clipping '+width);}
 }
 const touch=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,reducedMotion:'reduce'}),phone=await touch.newPage();await setup(phone);
 await phone.locator('#price-chart').scrollIntoViewIfNeeded();let b=await phone.locator('.price-bar').nth(2).boundingBox();await phone.touchscreen.tap(b.x+b.width/2,b.y+60);assert(await phone.locator('#price-tooltip').isVisible());assert.equal(await phone.locator('[data-tooltip-price]').textContent(),'-0,20');
 r=await phone.locator('#price-tooltip').boundingBox();assert(r.x>=0&&r.x+r.width<=390);assert.equal(await phone.locator('#price-tooltip').evaluate(e=>getComputedStyle(e).animationName),'none');await phone.locator('.price-chart-wrap').screenshot({path:'.tmp/huslyg-price-hover/mobile.png'});
 await phone.locator('#price-date').tap();assert(await phone.locator('#price-tooltip').isHidden());
 await phone.goto(origin+'/');await phone.getByRole('button',{name:'Åbn menu',exact:true}).tap();const link=phone.locator('#navigation .nav-prices');assert(await link.isVisible());await link.tap();await phone.locator('#price-results:visible').waitFor();assert(phone.url().includes('/elpriser.html'));
 assert.deepEqual(errors,[]);console.log('PASS: animated hover selection, exact negative/zero/positive prices, edge bubbles, keyboard, reset/error cleanup, mobile tap, reduced motion and responsive navigation. Synthetic prices; actual components in Chrome.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
