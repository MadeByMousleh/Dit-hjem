// El page preview: the real ElectricityPage through React Native Web with synthetic readings only,
// every external request blocked. Writes phone-width screenshots of the normal, loading and not connected states,
// plus the agreement sheet. Usage (repo root): node scripts/preview-electricity-browser.mjs <installed-playwright-index.mjs> [outDir]
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/electricity-preview';
if (!playwrightPath) { console.error('Usage: node scripts/preview-electricity-browser.mjs <installed-playwright-index.mjs> [outDir]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const entry = `import React from 'react'; import {createRoot} from 'react-dom/client'; import {ScrollView} from 'react-native';
import {DashboardViewStateProvider} from './src/hooks/useDashboardViewState'; import {ElectricityPage} from './src/components/ElectricityPage';
import {fixture} from 'fixture-data';
createRoot(document.getElementById('root')).render(<DashboardViewStateProvider><ScrollView style={{height:'100vh',backgroundColor:'#F1F3EF'}} contentContainerStyle={{paddingHorizontal:20,paddingTop:24,paddingBottom:40}}><ElectricityPage {...fixture}/></ScrollView></DashboardViewStateProvider>);`;
// A synthetic household: about 11 kWh a day, more in the evening and at the weekend.
const data = `const view=new URLSearchParams(location.search).get('state')||'normal';
const loading=view==='loading', off=view==='disconnected', none=view==='no-agreement';
const now=Date.now(), day=86400000, iso=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:'Europe/Copenhagen'});
const today=iso(now), month=today.slice(0,7), through=iso(now-day), throughDay=Number(through.slice(-2));
const kwhFor=i=>9.6+((i*7)%5)*0.6+(i%7>=5?2:0);
const days=Array.from({length:throughDay},(_,i)=>({at:month+'-'+String(i+1).padStart(2,'0')+'T00:00:00+02:00',kwh:kwhFor(i)}));
const prevMonth=new Date(month+'-01T12:00:00Z');prevMonth.setUTCMonth(prevMonth.getUTCMonth()-1);const pm=prevMonth.toISOString().slice(0,7);
const prevDays=Array.from({length:30},(_,i)=>({at:pm+'-'+String(i+1).padStart(2,'0')+'T00:00:00+02:00',kwh:kwhFor(i)*1.08}));
const monthTotal=days.reduce((s,p)=>s+p.kwh,0);
const usageSeries=off||loading?null:{aggregation:'Day',from:month+'-01',to:today,meterCount:1,points:days};
const agreement={supplier_id:'norlys',supplier_name:'Norlys',price_type:'spot',fixed_ore:null,markup_ore:4.5,subscription_dkk:29,date_from:'2025-03-01',date_to:null};
const agreements={records:none||off?[]:[agreement],loading:false,error:'',save:async()=>{}};
const auth={households:[{id:'h1',name:'Hjem'}],householdId:'h1',setHouseholdId(){},session:{user:{id:'u1',app_metadata:{}}},authError:'',authLoading:false};
const usage={auth,connected:loading?null:!off,connectionError:'',connectionReady:async()=>{},usage:usageSeries,loading,error:'',aggregation:'Day',anchor:month+'-01',load:async()=>{},availableYears:[2025,2026],agreements,
  meters:off?[]:[{id:'m1',metering_point_id:'571313100000012345',details:{address:'Krog-Meyers Vej 28, 6400 Sønderborg',gridOperatorName:'N1 A/S',meterNumber:'98765432',gridArea:'DK1',balanceSupplierName:'Norlys Energi A/S',balanceSupplierStartDate:'2025-03-01',consumerStartDate:'2019-06-15',meterReadingOccurrence:'PT15M'}}],
  currentMonthDays:usageSeries,previousMonthDays:off||loading?null:{aggregation:'Day',from:pm+'-01',to:month+'-01',meterCount:1,points:prevDays},
  monthlyUsage:off||loading?null:{aggregation:'Month',from:pm+'-01',to:today,meterCount:1,points:[{at:pm+'-01T00:00:00+02:00',kwh:prevDays.reduce((s,p)=>s+p.kwh,0)}]},monthlyLoading:loading,monthlyError:''};
const latest=days[days.length-1];
const card=(extra)=>({value:'',detail:'',...extra});
const widgetData={latest:off||loading?card({loading,metric:'—'}):card({kwh:latest.kwh,metric:latest.kwh.toLocaleString('da-DK',{maximumFractionDigits:1}),anchor:through,support:'Ca. 31,20 kr.'}),
  month:off||loading?card({metric:'—',loading}):card({kwh:monthTotal,metric:monthTotal.toLocaleString('da-DK',{maximumFractionDigits:1}),through,forecast:monthTotal/throughDay*31})};
for(const id of ['price','priceChart','cheapest','budget','usageChart','heatChart'])widgetData[id]=card({});
const preferences={pins:{dashboard:[],electricity:[]},appearances:{},ready:true,saving:false,key:'k',toggle:async()=>true,customize:async()=>true,move:async()=>true};
const supplier={id:'n1_344',name:'N1',area:'DK1'};
export const fixture={usage,prices:[],supplier,now,widgetData,widgetPreferences:preferences,onScrubChange(){},onOpenWidgets(){},onOpenWidget(){}};
const shape=[0.22,0.2,0.19,0.19,0.2,0.24,0.38,0.52,0.44,0.36,0.33,0.34,0.36,0.35,0.37,0.45,0.62,0.86,0.94,0.78,0.6,0.48,0.36,0.27];
export const patterns={loading,error:'',progress:loading?42:100,refresh(){},result:loading||off?null:{status:'ready',completeDays:312,expectedDays:330,missingDays:12,incompleteDays:6,loadFailed:false,
  hours:shape.map((v,index)=>({index,totalKwh:0,samples:312,averageKwh:v})),weekdays:[10.2,10.0,10.4,10.1,11.0,13.6,12.9].map((v,index)=>({index,totalKwh:0,samples:44,averageKwh:v})),peakHours:[17,18],peakWeekdays:[5],
  baseline:{status:'ready',watts:184,kwhPerDay:4.42,changed:false,completeDays:30,lastDay:through}}};
export const share={loading,error:'',archiveUnavailable:false,refresh(){},result:loading||off?null:{completeDays:28,expectedDays:30,flatDays:0,totalKwh:318.4,firstDay:pm+'-28',lastDay:through,shares:{cheap:0.19,other:0.55,expensive:0.26}}};`;
const fixtures = {
  data,
  patterns: `import {patterns} from 'fixture-data'; export function useElectricityPatterns(){return patterns;}`,
  share: `import {share} from 'fixture-data'; export function useElectricityPriceShare(){return share;}`,
  controls: `import React from 'react'; import {Text} from 'react-native'; export function EncryptedEnergyControls(){return React.createElement(Text,null,'[Forbind Eloverblik]');}`,
  haptics: `export const selectionAsync=async()=>{};export const impactAsync=async()=>{};export const notificationAsync=async()=>{};export const ImpactFeedbackStyle={};export const NotificationFeedbackType={};`,
  storage: `export default {getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}};`,
};
const map = [[/^fixture-data$/,'data'],[/\/useElectricityPatterns$/,'patterns'],[/\/useElectricityPriceShare$/,'share'],[/\/EncryptedEnergyControls$/,'controls'],[/^expo-haptics$/,'haptics'],[/^@react-native-async-storage\/async-storage$/,'storage']];
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],loader:{'.png':'dataurl','.ttf':'dataurl'},define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},logLevel:'error',banner:{js:'var process={env:{NODE_ENV:"production"}};'},plugins:[{name:'synthetic-only',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:resolve('node_modules/react-native-web/dist/index.js')}));
  for(const [filter,name] of map) b.onResolve({filter},()=>({path:name,namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:fixtures[a.path],resolveDir:process.cwd()}));
}}] });
const fonts = ['400Regular','500Medium','600SemiBold','700Bold'];
const html=`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{margin:0;width:100%;height:100%} ${fonts.map(f=>`@font-face{font-family:Nunito_${f};src:url('/${f}.ttf')}`).join(' ')}</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
const server=createServer(async(req,res)=>{
  if(req.url==='/app.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle.outputFiles[0].contents)}
  const font=fonts.find(f=>req.url===`/${f}.ttf`);
  if(font){res.setHeader('Content-Type','font/ttf');return res.end(await readFile(`node_modules/@expo-google-fonts/nunito/${font}/Nunito_${font}.ttf`))}
  res.setHeader('Content-Type','text/html');res.end(html);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:'chrome',headless:true});
let failed=false;
try{
  await mkdir(outDir,{recursive:true});
  const result={};
  for(const [state,width] of [['normal',390],['normal',320],['loading',390],['disconnected',390],['no-agreement',390]]){
    const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message)); // Blocked external price requests are expected; everything else counts.
    page.on('console',m=>{if(m.type()==='error'&&!m.text().startsWith('Failed to load resource'))errors.push(m.text())});
    await page.goto(`${origin}/?state=${state}`); await page.getByText('El',{exact:true}).first().waitFor();
    await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(700);
    const full=await page.evaluate(()=>{const s=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto'||getComputedStyle(d).overflowY==='scroll');return s?s.scrollHeight:844;});
    await page.setViewportSize({width,height:Math.min(6000,full+40)}); await page.waitForTimeout(300);
    const name=`${state}-${width}`;
    await page.screenshot({path:`${outDir}/${name}.png`,fullPage:true});
    if(state==='normal'&&width===390){
      // Choose a weekday, then open the agreement sheet and the supplier list.
      await page.getByRole('button',{name:/^Lørdag:/}).click(); await page.waitForTimeout(200);
      await page.setViewportSize({width,height:844});
      await page.getByRole('button',{name:'Rediger elaftale'}).click(); await page.waitForTimeout(500);
      await page.screenshot({path:`${outDir}/agreement-sheet-390.png`});
      await page.getByRole('button',{name:/^Elselskab: /}).click(); await page.waitForTimeout(500);
      await page.screenshot({path:`${outDir}/agreement-suppliers-390.png`});
    }
    if(state==='no-agreement'){
      await page.setViewportSize({width,height:844});
      await page.getByRole('button',{name:'Tilføj elaftale'}).click(); await page.waitForTimeout(500);
      await page.screenshot({path:`${outDir}/agreement-new-390.png`});
    }
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
    if(errors.length||overflow)failed=true;
    result[name]={errors,overflow,height:full,text:(await page.locator('#root').innerText()).split('\n').filter(Boolean).slice(0,16).join(' | ')};
    await context.close();
  }
  console.log(JSON.stringify(result,null,1));
}finally{await browser.close();server.close();}
if(failed)process.exitCode=1;
