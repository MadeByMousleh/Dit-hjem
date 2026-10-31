// Dashboard preview: real DashboardOverview, widget cards and bottom tabs through React Native Web,
// synthetic prices/usage only, every external request blocked. Writes phone-width screenshots.
// Usage (repo root): node scripts/preview-dashboard-browser.mjs <installed-playwright-index.mjs> [outDir]
// The legacy "before" shell is kept only for side-by-side comparisons of older revisions.
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/dashboard-preview', variant = process.argv[4] ?? 'after';
if (!playwrightPath) { console.error('Usage: node scripts/preview-dashboard-browser.mjs <installed-playwright-index.mjs> [outDir]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const shared = `
import React from 'react'; import {createRoot} from 'react-dom/client';
import {View, ScrollView} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {useElectricityWidgets} from './src/hooks/useElectricityWidgets';
const day = new Date(); day.setHours(0,0,0,0);
const shape = h => [62,55,50,48,47,52,78,118,142,121,96,84,76,70,72,88,124,168,186,152,118,96,82,70][h];
const prices = Array.from({length:192},(_,i)=>{const h=Math.floor(i/4)%24;const ore=shape(h)+(i%4)*1.5;return {startsAt:new Date(+day+i*900000),priceDkkMwh:Math.max(0,(ore-45)*6),totalOrePerKwh:ore+40,gridAndTaxOrePerKwh:85,intervalMinutes:15};});
const now = +day + 17*3600000 + 20*60000;
const supplier = {id:'n1',name:'N1',companyName:'N1 A/S',area:'DK1'};
window.data = {
 priceChart:{gridSupplier:supplier,value:'1,10 kr./kWh',detail:'Offentliggjorte elpriser',prices,now,note:'Kilde: Energinet'},
 price:{gridSupplier:supplier,priceDkk:2.09,value:'2,09 kr./kWh',metric:'2,09',unit:'kr./kWh',detail:'Kl. 17:15–17:30',support:'Inkl. net og afgifter'},
 latest:{kwh:12.4,anchor:'2026-10-28',value:'12,4 kWh',metric:'12,4',unit:'kWh',detail:'28. oktober',support:'Ca. 24,50 kr.'},
 month:{kwh:318.6,forecast:352.7,through:'2026-10-28',value:'318,6 kWh',metric:'318,6',unit:'kWh',detail:'Til 28. oktober',support:'Ca. 612,40 kr.'},
 cheapest:{start:+day+28*3600000,value:'04:00–05:00',metric:'04:00–05:00',detail:'30. oktober',support:'Ca. 0,87 kr./kWh'},
 budget:{through:'2026-10-28',limit:400,predicted:352.7,value:'318,6 / 400 kWh',metric:'318,6',unit:'kWh',detail:'Af 400 kWh · til 28/10',support:'Forventet 352,7 kWh',progress:0.8},
 usageChart:{value:'',detail:''}, heatChart:{value:'',detail:''},
};
window.now = now;
window.loadingView = new URLSearchParams(location.search).has('loading');
// Not connected to Eloverblik: the usage cards show grey preview bars and a connect button.
if (new URLSearchParams(location.search).has('disconnected')) for (const id of ['latest','month','budget','usageChart']) window.data[id] = {value:'—',detail:'',metric:'—',disconnected:true};
`;
const beforeShell = `
import {PinnedElectricityWidgets} from './src/components/ElectricityWidgets';
import {BottomTabs} from './src/components/BottomTabs';
import {AppText as Text} from './src/components/AppText';
import {styles} from './src/styles/appStyles';
function Screen(){const preferences=useElectricityWidgets('fixture','house');
 return <View style={[styles.safeArea,{height:'100vh'}]}><ScrollView style={styles.dashboardScroll} contentContainerStyle={[styles.scrollContent, styles.scrollContentGrow]}>
  <View style={[styles.container, styles.containerMobile]}>
   <View style={styles.header}><Text style={styles.brand}>HUSLYG</Text></View>
   <PinnedElectricityWidgets location="dashboard" preferences={preferences} data={window.data} onManage={()=>{}} onOpen={()=>{}} />
  </View></ScrollView><BottomTabs activeTab="dashboard" onSelect={()=>{}}/></View>;}
`;
const afterShell = `
import {DashboardOverview} from './src/components/DashboardOverview';
import {BottomTabs} from './src/components/BottomTabs';
import {styles} from './src/styles/appStyles';
function Screen(){const preferences=useElectricityWidgets('fixture','house');
 return <View style={[styles.safeArea,{height:'100vh'}]}><ScrollView style={styles.dashboardScroll} contentContainerStyle={[styles.scrollContent, styles.scrollContentGrow]}>
  <DashboardOverview isMobile profileName="Test Bruger" now={window.now} prices={window.loadingView?[]:window.data.priceChart.prices} isSample={!!window.loadingView} loading={!!window.loadingView} widgetPreferences={preferences} widgetData={window.loadingView?Object.fromEntries(Object.entries(window.data).map(([k,v])=>[k,{...v,loading:true,prices:[]}])):window.data} onManageWidgets={()=>{}} onOpenWidget={()=>{}} />
  </ScrollView><BottomTabs activeTab="dashboard" onSelect={()=>{}}/></View>;}
`;
const entry = shared + (variant === 'after' ? afterShell : beforeShell) + `
const metrics={frame:{x:0,y:0,width:390,height:844},insets:{top:47,left:0,right:0,bottom:34}};
import {DashboardViewStateProvider} from './src/hooks/useDashboardViewState';
createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={metrics}><DashboardViewStateProvider><Screen/></DashboardViewStateProvider></SafeAreaProvider>);`;
const fixture = `
const ids=['price','priceChart','latest','month','cheapest','budget'];
window.widgetStorage=JSON.stringify({dashboard:ids,electricity:[],appearances:{latest:{background:'default',text:'auto',size:'tiny'},month:{background:'default',text:'auto',size:'tiny'}}});
export default {getItem:async()=>window.widgetStorage,setItem:async(_,v)=>{window.widgetStorage=v},removeItem:async()=>{}};
export const fetchHistoricalPrices=async()=>[]; export const fetchGridSuppliers=async()=>[]; export const getCachedPrices=async()=>null; export const fetchPrices=async()=>[]; export const createSamplePrices=()=>[]; export const toOrePerKwh=v=>v/10; export const GRID={};
`;
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],loader:{'.png':'dataurl','.ttf':'dataurl'},define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},plugins:[{name:'synthetic-only',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:resolve('node_modules/react-native-web/dist/index.js')}));
  b.onResolve({filter:/^(?:@react-native-async-storage\/async-storage|\.\.\/prices)$/},()=>({path:'fixture',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:fixture,loader:'js'}));
}}], banner:{js:'var process={env:{NODE_ENV:"production"}};'} });
const fonts = ['400Regular','500Medium','600SemiBold','700Bold','800ExtraBold'];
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
try{
  await mkdir(outDir,{recursive:true});
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage(), errors=[];
  page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(origin); await page.getByTestId('electricity-widget-priceChart').waitFor();
  await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(800);
  await page.screenshot({path:`${outDir}/${variant}-390.png`});
  // Full-length view: stretch the scroll area so every widget is visible.
  const full=await page.evaluate(()=>{const s=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto'||getComputedStyle(d).overflowY==='scroll');return s?s.scrollHeight:844;});
  await page.setViewportSize({width:390,height:Math.min(4000,full+140)}); await page.waitForTimeout(400);
  await page.screenshot({path:`${outDir}/${variant}-390-full.png`});
  // Interaction check on the price card: choose an hour, then go to the next day.
  await page.setViewportSize({width:390,height:844}); await page.waitForTimeout(300);
  const card=page.getByTestId('electricity-widget-priceChart'), box=await card.boundingBox();
  const interaction={};
  if(box){
    await page.mouse.click(box.x+box.width*0.15, box.y+box.height*0.62); await page.waitForTimeout(300);
    interaction.afterTap=(await card.innerText()).split(String.fromCharCode(10)).slice(0,6).join(' | ');
    const next=card.getByLabel('Næste dag');
    if(await next.count()){await next.first().click(); await page.waitForTimeout(500); interaction.nextDay=(await card.innerText()).split(String.fromCharCode(10)).slice(0,6).join(' | ');}
    await card.screenshot({path:`${outDir}/${variant}-price-card.png`});
  }
  // Card height versus content height, to catch empty space at the bottom of cards.
  interaction.heights=await page.evaluate(()=>[...document.querySelectorAll('[data-testid^="electricity-widget-"]')].map(card=>{const inner=card.firstElementChild;const cs=getComputedStyle(card);return {id:card.dataset.testid.replace('electricity-widget-',''),card:Math.round(card.getBoundingClientRect().height),content:Math.round(inner.getBoundingClientRect().height),padding:cs.paddingTop+'/'+cs.paddingBottom};}));
  // Edit mode and the settings sheet for the price card.
  await page.getByRole('button',{name:'Rediger overblik',exact:true}).click(); await page.waitForTimeout(400);
  await page.screenshot({path:`${outDir}/${variant}-edit.png`});
  await page.getByRole('button',{name:'Indstillinger for Elpris',exact:true}).click(); await page.waitForTimeout(600);
  await page.screenshot({path:`${outDir}/${variant}-edit-sheet.png`});
  await page.keyboard.press('Escape').catch(()=>{});
  // Loading view with skeletons.
  const loadingPage=await context.newPage(); await loadingPage.goto(origin+'/?loading=1'); await loadingPage.waitForTimeout(900);
  await loadingPage.screenshot({path:`${outDir}/${variant}-loading.png`});
  const offPage=await context.newPage(); offPage.on('pageerror',e=>errors.push(e.message));
  await offPage.goto(origin+'/?disconnected=1'); await offPage.getByTestId('electricity-widget-priceChart').waitFor(); await offPage.waitForTimeout(800);
  const offFull=await offPage.evaluate(()=>{const s=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto'||getComputedStyle(d).overflowY==='scroll');return s?s.scrollHeight:844;});
  await offPage.setViewportSize({width:390,height:Math.min(4000,offFull+140)}); await offPage.waitForTimeout(400);
  await offPage.screenshot({path:`${outDir}/${variant}-disconnected.png`});
  interaction.connectButtons=await offPage.getByRole('button',{name:'Forbind Eloverblik'}).count();
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  console.log(JSON.stringify({variant,errors,overflow,fullHeight:full,interaction}));
}finally{await browser.close();server.close();}
