// Boligen and Mit hjem preview: the real HomePropertyPage and HomeCategories through React Native Web,
// with a synthetic house (BBR facts, parcel, roof, electricity). Every external request is blocked.
// Usage (repo root): node scripts/preview-property-browser.mjs <installed-playwright-index.mjs> [outDir]
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/property-preview';
if (!playwrightPath) { console.error('Usage: node scripts/preview-property-browser.mjs <installed-playwright-index.mjs> [outDir]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const entry = `import React from 'react'; import {createRoot} from 'react-dom/client';
import {ScrollView} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {DashboardViewStateProvider} from './src/hooks/useDashboardViewState';
import {HomePropertyPage} from './src/components/HomePropertyPage';
import {HomeCategories} from './src/components/HomeCategories';
const view=new URLSearchParams(location.search).get('view')||'property';
const metrics={frame:{x:0,y:0,width:390,height:844},insets:{top:47,left:0,right:0,bottom:34}};
const screen=view==='home'?<ScrollView style={{height:'100vh',backgroundColor:'#F1F3EF'}} contentContainerStyle={{paddingHorizontal:20,paddingTop:24}}><HomeCategories onSelect={()=>{}}/></ScrollView>
 :<HomePropertyPage address="Testvej 12, 6400 Sønderborg" selected onBack={()=>{}} navigation={null} gridSupplier={{id:'n1_c',name:'N1',companyName:'N1 A/S',area:'DK1',meterVerified:true,evidenceSource:'Bekræftet via Eloverblik'}}/>;
createRoot(document.getElementById('root')).render(<SafeAreaProvider initialMetrics={metrics}><DashboardViewStateProvider>{screen}</DashboardViewStateProvider></SafeAreaProvider>);`;
const property = { addressId: 'addr-1', address: 'Testvej 12, 6400 Sønderborg', fetchedAt: new Date().toISOString(), source: 'BBR', sections: [
  { title: 'Din bolig / enhed', records: [{ id: 'u1', fields: [{ key: 'enh027', label: '', value: '134' }, { key: 'enh031', label: '', value: '5' }, { key: 'enh066', label: '', value: '1' }, { key: 'enh065', label: '', value: '1' }] }] },
  { title: 'Bygningen', records: [{ id: 'b1', fields: [{ key: 'byg026', label: '', value: '1962' }, { key: 'byg054', label: '', value: '1' }, { key: 'byg056', label: '', value: '1' }, { key: 'byg032', label: '', value: '1' }, { key: 'byg027', label: '', value: '1969' }, { key: 'byg039', label: '', value: '134' }] }] },
] };
const geometry = { addressId: 'addr-1', point: [50, 50], bbox: [0, 0, 100, 75], longitude: 9.8, latitude: 54.9, source: 'Synthetic', notice: '', warnings: [],
  parcels: [{ id: 'p1', number: '12ab', registeredArea: 812, polygons: [[[[10, 8], [90, 8], [90, 68], [10, 68], [10, 8]]]] }],
  buildings: [{ id: 'h1', bbrId: 'b1', main: true, associated: false, height: 6, heightSource: '', outlineSource: '', roofMaterial: { label: 'Tegl' }, rings: [[[35, 30], [65, 30], [65, 50], [35, 50], [35, 30]]] },
    { id: 'h2', bbrId: null, main: false, associated: true, height: 3, heightSource: '', outlineSource: '', rings: [[[70, 40], [82, 40], [82, 52], [70, 52], [70, 40]]] }] };
const sky = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#9fb59a"/><rect x="150" y="110" width="110" height="80" fill="#8a6f63"/><rect x="0" y="230" width="400" height="30" fill="#c9c9c2"/></svg>');
const stubs = {
  session: `export function useHouseholdSession(){return {session:{user:{id:'u1',email:'test@example.com'}},households:[{id:'h1',name:'Hjem'}],householdId:'h1',authError:'',signOut:async()=>{}};}`,
  overview: `const snap={v:1,address:'Testvej 12, 6400 Sønderborg',property:${JSON.stringify(property)},location:{x:9.8,y:54.9},supplierName:'N1 A/S',supplierSource:'Bekræftet via Eloverblik',fetchedAt:Date.now()};
    export const homeOverviewKey=()=>'k';export const peekHomeOverview=()=>snap;export async function readHomeOverview(){return snap;}export async function saveHomeOverview(){}
    export async function readHomeDetail(){return null;}export async function saveHomeDetail(){}export function gridCompanyName(id,name){return name;}`,
  insights: `export async function homeInsight(mode){if(mode==='geometry')return ${JSON.stringify(geometry)};throw Error('Ingen højdedata i preview');}`,
  lidar: `export function getHouseLidarModel(){return null;}`,
  storage: `export async function loadProfile(){return {address:'Testvej 12, 6400 Sønderborg'};}`,
  supabase: `export const API_URL='http://127.0.0.1:1';`,
  patterns: `export function useElectricityPatterns(){return {result:{annual:{year:2026,kwh:4711,completeDays:300,expectedDays:301},baseline:{status:'ok',watts:117,kwhPerDay:2.8}},loading:false,error:''};}`,
  photos: `export const photoCacheKey=()=>'p';export async function readPhotoManifest(){return {photos:[{direction:'south',capturedAt:'2025-05-12T10:00:00Z',marker:{x:.5,y:.5}},{direction:'east',capturedAt:'2025-05-12T10:00:00Z'},{direction:'north',capturedAt:'2025-05-12T10:00:00Z'},{direction:'west',capturedAt:'2025-05-12T10:00:00Z'},{direction:'nadir',capturedAt:'2025-05-12T10:00:00Z'}],fetchedAt:Date.now(),renderVersion:2};}export async function savePhotoManifest(){}export async function getCachedPhoto(){return ${JSON.stringify(sky)};}`,
  documents: `export async function propertyDocuments(){return {documents:[{id:'d1',name:'Stueplan 1962.pdf',mime:'application/pdf',revision:1,updated_at:'2026-03-02T10:00:00Z'}]};}`,
  haptics: `export const selectionAsync=async()=>{};export const impactAsync=async()=>{};export const notificationAsync=async()=>{};export const ImpactFeedbackStyle={};export const NotificationFeedbackType={};`,
  async: `export default {getItem:async()=>null,setItem:async()=>{},removeItem:async()=>{}};`,
  empty: `export const cacheDirectory=null;export async function isAvailableAsync(){return false};export async function shareAsync(){};export async function writeAsStringAsync(){};export async function deleteAsync(){};export async function getInfoAsync(){return {exists:false}};export async function readAsStringAsync(){return ''};export const EncodingType={UTF8:'utf8',Base64:'base64'};export async function getDocumentAsync(){return {canceled:true}};export const randomUUID=()=>'x';`,
};
const map = [[/\/useHouseholdSession$/,'session'],[/\/home-overview-cache$/,'overview'],[/\/home-insights$/,'insights'],[/\/homeLidarModel$/,'lidar'],[/\/services\/storage$/,'storage'],[/\/services\/supabase$/,'supabase'],[/\/useElectricityPatterns$/,'patterns'],[/\/home-photo-cache$/,'photos'],[/\/property-documents$/,'documents'],[/^expo-haptics$/,'haptics'],[/^@react-native-async-storage\/async-storage$/,'async'],[/^expo-(file-system\/legacy|sharing|document-picker|crypto)$/,'empty']];
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],loader:{'.png':'dataurl','.ttf':'dataurl','.jpg':'dataurl'},define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},logLevel:'error',plugins:[{name:'synthetic-only',setup(b){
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
  for(const [view,width] of [['property',390],['property',320],['home',390]]){
    const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(origin)||route.request().url().startsWith('data:')?route.continue():route.abort());
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_CONNECTION/.test(m.text()))errors.push(m.text())});
    await page.goto(`${origin}/?view=${view}`); await page.getByText(view==='home'?'Mit hjem':'Boligen',{exact:true}).first().waitFor();
    await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(1200);
    const full=await page.evaluate(()=>Math.max(...[...document.querySelectorAll('div')].filter(d=>['auto','scroll'].includes(getComputedStyle(d).overflowY)).map(d=>d.scrollHeight),844));
    await page.setViewportSize({width,height:Math.min(5000,full+20)}); await page.waitForTimeout(500);
    const name=`${view}-${width}`;
    await page.screenshot({path:`${outDir}/${name}.png`});
    result[name]={errors,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),height:full,text:(await page.locator('#root').innerText()).split('\n').filter(Boolean).join(' | ').slice(0,1200)};
    await context.close();
  }
  console.log(JSON.stringify(result,null,1));
}finally{await browser.close();server.close();}
