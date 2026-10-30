// Profile page preview: the real ProfilePage through React Native Web with synthetic data only,
// login, storage, address search and every external request stubbed. Writes phone-width screenshots.
// Usage (repo root): node scripts/preview-profile-browser.mjs <installed-playwright-index.mjs> [outDir]
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/profile-preview';
if (!playwrightPath) { console.error('Usage: node scripts/preview-profile-browser.mjs <installed-playwright-index.mjs> [outDir]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const entry = `import React, {useState} from 'react'; import {createRoot} from 'react-dom/client';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {ProfilePage} from './src/components/ProfilePage';
import {DashboardViewStateProvider} from './src/hooks/useDashboardViewState';
const view=new URLSearchParams(location.search).get('state')||'normal';
function Screen(){
 const [name,setName]=useState(view==='empty'?'':'Mohammed Mousleh');
 const [address,setAddress]=useState(view==='empty'?'':'Krog-Meyers Vej 28, 6400 Sønderborg');
 const [low,setLow]=useState(true);
 const reminder={preference:{enabled:true,amount:1,unit:'days'},ready:true,status:'',update:async()=>true};
 const noop=async()=>{};
 return <ProfilePage wasteReminder={reminder} profileName={name} setProfileName={setName} profileEmail="test@example.com" profileSaved={false} profileSaving={false} profileError=""
  saveProfile={noop} address={address} setAddress={setAddress} addressSelected={!!address} addressSuggestions={[]} chooseAddress={async s=>setAddress(s.text)} addressLookupLoading={false} addressError=""
  selectedSupplier={{id:'n1_c',name:'N1 (Syd)',companyName:'N1 A/S',area:'DK1'}}
  lowPriceAlerts={low} setLowPriceAlerts={setLow} lowPriceAlertStatus="scheduled" lowPriceAlertThresholdOre={150} setLowPriceAlertThresholdOre={noop}
  highPriceAlerts={false} setHighPriceAlerts={noop} highPriceAlertStatus="off" highPriceAlertThresholdOre={250} setHighPriceAlertThresholdOre={noop}
  consumptionBudgetAlerts={true} setConsumptionBudgetAlerts={noop} consumptionBudgetAlertStatus="near-limit" consumptionBudgetUnit="kwh" consumptionBudgetLimit={400} setConsumptionBudget={noop}
  chargingWindowAlerts={true} setChargingWindowAlerts={noop} chargingWindowAlertStatus="error" chargingDurationHours={4} chargingReadyByHour={7} setChargingWindow={noop}
  monthlyEnergySummaryAlerts={false} setMonthlyEnergySummaryAlerts={noop} monthlyEnergySummaryHour={9} setMonthlyEnergySummary={noop} navigation={null}/>;
}
const metrics={frame:{x:0,y:0,width:390,height:844},insets:{top:47,left:0,right:0,bottom:34}};
createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={metrics}><DashboardViewStateProvider><Screen/></DashboardViewStateProvider></SafeAreaProvider>);`;
const stubs = {
  session: `export function useHouseholdSession(){return {session:{user:{id:'u1',email:'test@example.com'}},households:[{id:'h1',name:'Huset på Krog-Meyers Vej'}],householdId:'h1',authError:'',signOut:async()=>{}};}`,
  vault: `export function useEnergyVault(){return {exportCurrentData:async()=>({}),close(){}};}`,
  addresses: `export async function searchAddresses(q){await new Promise(r=>setTimeout(r,50));return [{id:'r1',text:'Krog-Meyers Vej, 6400 Sønderborg',searchText:'Krog-Meyers Vej '},{id:'a1',text:'Krog-Meyers Vej 28, 6400 Sønderborg',x:1,y:2,municipalityCode:'0540',postcode:'6400',kind:'address'},{id:'a2',text:'Krog-Meyers Vej 30, 6400 Sønderborg',x:1,y:2,municipalityCode:'0540',postcode:'6400',kind:'address'}];} export async function resolveAddress(id,text){return {id,text,x:1,y:2};}`,
  privacy: `export async function accountPrivacy(){return {homes:[]};}`,
  cleanup: `export async function eraseAccountDeviceData(){}`,
  haptics: `export const selectionAsync=async()=>{};export const impactAsync=async()=>{};export const notificationAsync=async()=>{};export const ImpactFeedbackStyle={};export const NotificationFeedbackType={};`,
  storage: `export default {getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}};`,
  empty: `export const cacheDirectory=null;export async function isAvailableAsync(){return false};export async function shareAsync(){};export async function writeAsStringAsync(){};export async function deleteAsync(){};export const EncodingType={UTF8:'utf8'};`,
};
const map = [[/\/useHouseholdSession$/,'session'],[/\/EnergyVaultGate$/,'vault'],[/^\.\.\/addresses$/,'addresses'],[/\/account-privacy$/,'privacy'],[/\/account-device-cleanup$/,'cleanup'],[/^expo-haptics$/,'haptics'],[/^@react-native-async-storage\/async-storage$/,'storage'],[/^expo-(file-system\/legacy|sharing)$/,'empty']];
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],loader:{'.png':'dataurl','.ttf':'dataurl'},define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},logLevel:'error',plugins:[{name:'synthetic-only',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:resolve('node_modules/react-native-web/dist/index.js')}));
  for(const [filter,name] of map) b.onResolve({filter},()=>({path:name,namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:stubs[a.path]}));
}}], banner:{js:'var process={env:{NODE_ENV:"production"}};'} });
const fonts = ['400Regular','500Medium','600SemiBold','700Bold'];
const html=`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{margin:0;width:100%;height:100%;display:flex;flex-direction:column} ${fonts.map(f=>`@font-face{font-family:Nunito_${f};src:url('/${f}.ttf')}`).join(' ')}</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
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
  const result={};
  for(const [state,width] of [['normal',390],['normal',320],['empty',390]]){
    const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto(`${origin}/?state=${state}`); await page.getByText('Profil',{exact:true}).first().waitFor();
    await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(600);
    const full=await page.evaluate(()=>{const s=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto'||getComputedStyle(d).overflowY==='scroll');return s?s.scrollHeight:844;});
    await page.setViewportSize({width,height:Math.min(4000,full+20)}); await page.waitForTimeout(300);
    const name=`${state}-${width}`;
    await page.screenshot({path:`${outDir}/${name}.png`});
    result[name]={errors,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),height:full,text:(await page.locator('#root').innerText()).split('\n').filter(Boolean).join(' | ').slice(0,900)};
    if(state==='normal'&&width===390){
      await page.setViewportSize({width:390,height:844});
      await page.getByRole('button',{name:/^Adresse:/}).click(); await page.waitForTimeout(400);
      await page.getByLabel('Søg efter din adresse').fill('Krog-Meyers'); await page.waitForTimeout(700);
      await page.screenshot({path:`${outDir}/address-sheet.png`});
      await page.getByRole('button',{name:'Vælg Krog-Meyers Vej 30, 6400 Sønderborg'}).click(); await page.waitForTimeout(500);
      result.afterChoose=await page.getByRole('button',{name:/^Adresse:/}).getAttribute('aria-label');
      await page.getByRole('button',{name:/^Billig strøm\./}).click(); await page.waitForTimeout(400);
      await page.screenshot({path:`${outDir}/alert-sheet.png`});
      await page.getByRole('button',{name:'Luk'}).last().click(); await page.waitForTimeout(300);
      await page.getByRole('button',{name:/^Opladning af elbil\./}).click(); await page.waitForTimeout(400);
      await page.screenshot({path:`${outDir}/charging-sheet.png`});
      result.sheetErrors=errors.slice();
    }
    await context.close();
  }
  console.log(JSON.stringify(result,null,1));
}finally{await browser.close();server.close();}
