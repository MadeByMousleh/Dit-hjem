// Intro preview: the real AccountSetup through React Native Web, clicked through every screen with synthetic
// answers. Login, storage, providers and prices are stubbed; address/photo/BBR requests are answered locally.
// Usage (repo root): node scripts/preview-onboarding-browser.mjs <installed-playwright-index.mjs> [outDir] [photo.png]
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/onboarding-preview', photoPath = process.argv[4];
const previewWidth = Number(process.env.INTRO_PREVIEW_WIDTH ?? 390);
if (![320, 390].includes(previewWidth)) throw Error('INTRO_PREVIEW_WIDTH must be 320 or 390.');
if (!playwrightPath) { console.error('Usage: node scripts/preview-onboarding-browser.mjs <installed-playwright-index.mjs> [outDir] [photo.png]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const entry = `import React from 'react'; import {createRoot} from 'react-dom/client';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AccountSetup} from './src/screens/AccountSetup';
const metrics={frame:{x:0,y:0,width:${previewWidth},height:844},insets:{top:47,left:0,right:0,bottom:34}};
createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={metrics}><AccountSetup onFinish={()=>{window.finished=true;}}/></SafeAreaProvider>);`;
const midnight = new Date(); midnight.setHours(0, 0, 0, 0);
const stubs = {
  session: `export function useHouseholdSession(){return {session:{user:{id:'u1',email:'test@example.com',user_metadata:{}}},households:[{id:'h1',name:'Hjem'}],householdId:'h1'};}`,
  vault: `export function useEnergyVault(){return {data:{meters:[],heating:[]}};}`,
  power: `export function usePowerSetup(){return {state:'ready',busy:false,message:'',error:'',connect:async()=>{},check:async()=>{}};}`,
  widgets: `export function useElectricityWidgets(){return {ready:true,appearances:{},customize:async()=>true};}`,
  waste: `export async function saveWastePreference(){}`,
  heating: `export async function hasPrivateHeatingConnection(){return false;} export async function syncHeating(){return {connected:true};}`,
  supabase: `export const API_URL=location.origin; export async function getSupabase(){return {auth:{updateUser:async()=>({error:null})}};}`,
  storage: `export async function loadProfile(){return {firstName:'Gemt',lastName:'Navn',address:'Gemtvej 1, 6400 Sønderborg',addressId:'a9',addressX:9.8,addressY:54.9,municipalityCode:'0540',postcode:'6400'};} export async function saveProfile(){}`,
  profile: `export function isPreciseAddress(v){return !!v&&v.kind==='address'&&!v.searchText&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&/^\\d{4}$/.test(v.municipalityCode??'')&&/^\\d{4}$/.test(v.postcode??'');}
    export async function findAddressGrid(){await new Promise(r=>setTimeout(r,300));return {id:'n1_344',name:'N1 A/S'};} export async function saveSetupProfile(){}`,
  addresses: `export async function searchAddresses(){await new Promise(r=>setTimeout(r,80));return [{id:'r1',text:'Krog-Meyers Vej, 6400 Sønderborg',searchText:'Krog-Meyers Vej '},{id:'a1',kind:'address',text:'Krog-Meyers Vej 28, Ulkebøl, 6400 Sønderborg',x:9.8,y:54.9,municipalityCode:'0540',postcode:'6400'},{id:'a2',kind:'address',text:'Krog-Meyers Vej 30, Ulkebøl, 6400 Sønderborg',x:9.8,y:54.9,municipalityCode:'0540',postcode:'6400'}];} export async function resolveAddress(id,text){return {id,text};}`,
  prices: `const shape=h=>[0.95,0.9,0.86,0.84,0.88,1.05,1.45,1.9,2.15,1.8,1.55,1.42,1.32,1.3,1.38,1.62,2.05,2.48,2.7,2.25,1.84,1.52,1.28,1.1][h];
    const day=new Date(${+midnight});export const GRID_SUPPLIERS=[{id:'n1_344',name:'N1',area:'DK1'}];
    export async function fetchPrices(){await new Promise(r=>setTimeout(r,250));return Array.from({length:96},(_,i)=>({startsAt:new Date(+day+i*900000),totalOrePerKwh:shape(Math.floor(i/4))*100,priceDkkMwh:0,gridAndTaxOrePerKwh:0}));}`,
  returns: `export function isEloverblikReturnUrl(){return false;}`,
  blank: `export function EloverblikDataInformation(){return null;} export function ExistingAuthorizationHelp(){return null;} export function ElectricityImportProgress(){return null;}`,
  haptics: `export const selectionAsync=async()=>{};export const impactAsync=async()=>{};export const notificationAsync=async()=>{};export const ImpactFeedbackStyle={};export const NotificationFeedbackType={};`,
  async: `export default {getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}};`,
};
const map = [[/\/useHouseholdSession$/,'session'],[/\/EnergyVaultGate$/,'vault'],[/\/usePowerSetup$/,'power'],[/\/useElectricityWidgets$/,'widgets'],[/\/useWasteReminder$/,'waste'],[/\/private-heating$/,'heating'],[/\/services\/supabase$/,'supabase'],[/\/services\/storage$/,'storage'],[/\/onboarding-profile$/,'profile'],[/^\.\.\/addresses$/,'addresses'],[/^\.\.\/prices$/,'prices'],[/\/eloverblik-return$/,'returns'],[/\/(EloverblikDataInformation|EncryptedEnergyControls|ElectricityImportProgress)$/,'blank'],[/^expo-haptics$/,'haptics'],[/^@react-native-async-storage\/async-storage$/,'async']];
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],loader:{'.png':'dataurl','.ttf':'dataurl','.json':'json'},define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},logLevel:'error',plugins:[{name:'synthetic-only',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:resolve('node_modules/react-native-web/dist/index.js')}));
  for(const [filter,name] of map) b.onResolve({filter},()=>({path:name,namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:stubs[a.path]}));
}}], banner:{js:'var process={env:{NODE_ENV:"production"}};'} });
const property = { sections: [
  { title: 'Din bolig / enhed', records: [{ fields: [{ key: 'enh027', value: '134' }, { key: 'enh031', value: '5' }] }] },
  { title: 'Bygningen', records: [{ fields: [{ key: 'byg026', value: '1962' }, { key: 'byg056', value: '1' }, { key: 'byg032', value: '1' }, { key: 'byg027', value: '1969' }] }] },
] };
const photo = photoPath && existsSync(photoPath) ? await readFile(photoPath) : null;
const fonts = ['400Regular','500Medium','600SemiBold','700Bold'];
const html=`<html><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body,#root{margin:0;width:100%;height:100%;display:flex;flex-direction:column;background:#F1F3EF} ${fonts.map(f=>`@font-face{font-family:Nunito_${f};src:url('/${f}.ttf')}`).join(' ')}</style></head><body><div id="root"></div><script src="/app.js"></script></body></html>`;
const server=createServer(async(req,res)=>{
  if(req.url==='/app.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle.outputFiles[0].contents)}
  const font=fonts.find(f=>req.url===`/${f}.ttf`);
  if(font){res.setHeader('Content-Type','font/ttf');return res.end(await readFile(`node_modules/@expo-google-fonts/nunito/${font}/Nunito_${font}.ttf`))}
  if(req.url.startsWith('/api/address/search')){
    const q=new URL(req.url,'http://x').searchParams;
    await new Promise(r=>setTimeout(r,400));
    if(q.get('mode')==='bbr'){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(property));}
    if(q.get('mode')==='photos'&&!q.get('direction')){res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(photo?{photos:[{direction:'south',capturedAt:'2025-05-12',marker:{x:.5,y:.4}}],renderVersion:2}:{photos:[]}));}
    if(photo){res.setHeader('Content-Type','image/png');return res.end(photo);}
  }
  res.setHeader('Content-Type','text/html');res.end(html);
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
  await mkdir(outDir,{recursive:true});
  const context=await browser.newContext({viewport:{width:previewWidth,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const page=await context.newPage(), errors=[], shots=[], overflows=[];
  page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.goto(origin); await page.getByText('Kom i gang',{exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(500);
  const shot=async(name)=>{await page.waitForTimeout(450);if(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth))overflows.push(name);await page.screenshot({path:`${outDir}/${name}.png`});shots.push(name);};
  const press=async(label)=>{await page.getByRole('button',{name:label,exact:true}).last().click();};
  await shot('01-velkommen'); await press('Kom i gang');
  await page.waitForTimeout(300);
  const emptyAtStart=(await page.getByLabel('Fornavn').inputValue())===''&&(await page.getByLabel('Efternavn').inputValue())==='';
  await page.getByLabel('Fornavn').fill('Mohammed'); await page.getByLabel('Efternavn').fill('Mousleh'); await shot('02-navn'); await press('Fortsæt');
  const addressEmpty=(await page.getByLabel('Søg efter din adresse').inputValue())==='';if(!addressEmpty)throw Error('Address was prefilled');
  await page.getByLabel('Søg efter din adresse').fill('Krog-Meyers'); await page.waitForTimeout(500); await shot('03-adresse-soeg');
  await page.getByRole('button',{name:'Vælg Krog-Meyers Vej 28, Ulkebøl, 6400 Sønderborg'}).click(); await page.waitForTimeout(1600); await shot('04-adresse-fundet'); await press('Det er mit hjem');
  await page.waitForTimeout(700); await shot('05-elpris');
  await page.getByRole('button',{name:'Dyr fra: 10 øre højere'}).click(); await page.getByRole('button',{name:'Dyr fra: 10 øre højere'}).click(); await shot('06-elpris-justeret'); await press('Det passer');
  await shot('07-elbil-tom'); await page.getByRole('radio',{name:/^Ja/}).click(); await shot('08-elbil-ja'); await press('Fortsæt');
  await shot('09-paamindelser'); await press('Fortsæt');
  await shot('10-el-mitid'); await press('Gør det senere');
  // Varme is hidden without the heating flag, so the next screen is the last one.
  const heatShown=await page.getByText('Og din varme?').count();
  if(heatShown)throw Error('Heat step shown without the heating flag');
  await page.waitForTimeout(400); await shot('12-klar'); await press('Åbn mit overblik'); await page.waitForTimeout(400);
  const finished=await page.evaluate(()=>window.finished===true);
  const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth);
  // Motion frames: the welcome drawing mid-way, and a page sliding in, with animations on.
  const motion=await browser.newContext({viewport:{width:previewWidth,height:844},deviceScaleFactor:2,reducedMotion:'no-preference'});
  await motion.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
  const live=await motion.newPage(); await live.goto(origin); await live.getByText('Kom i gang',{exact:true}).waitFor();
  for(const ms of [250,700,1600]){await live.waitForTimeout(ms===250?250:ms-(ms===700?250:700));await live.screenshot({path:`${outDir}/motion-welcome-${ms}ms.png`});shots.push(`motion-welcome-${ms}ms`);}
  await live.getByRole('button',{name:'Kom i gang',exact:true}).click(); await live.waitForTimeout(140); await live.screenshot({path:`${outDir}/motion-slide-140ms.png`}); shots.push('motion-slide-140ms');
  await motion.close();
  const report={width:previewWidth,errors,overflow,overflows,finished,shots,emptyAtStart,scope:'Actual AccountSetup rendered in React Native Web with synthetic data; not a native device test'};
  await writeFile(`${outDir}/verification.json`,JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report,null,1));
  if(errors.length||overflow||overflows.length||!finished||!emptyAtStart)process.exitCode=1;
}finally{await browser.close();server.close();}
