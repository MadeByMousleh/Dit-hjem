// Heat page preview: the real HeatingPage through React Native Web with synthetic readings only,
// every external request blocked. Writes phone-width screenshots of the normal, loading and not connected states.
// Usage (repo root): node scripts/preview-heating-browser.mjs <installed-playwright-index.mjs> [outDir]
import { readFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const playwrightPath = process.argv[2], outDir = process.argv[3] ?? '.tmp/heating-preview';
if (!playwrightPath) { console.error('Usage: node scripts/preview-heating-browser.mjs <installed-playwright-index.mjs> [outDir]'); process.exit(2); }
const { build } = await import(pathToFileURL(resolve('node_modules/esbuild/lib/main.js')).href);
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);

const entry = `import React from 'react'; import {createRoot} from 'react-dom/client'; import {ScrollView, View} from 'react-native';
import {DashboardViewStateProvider} from './src/hooks/useDashboardViewState'; import {HeatingPage} from './src/components/HeatingPage';
createRoot(document.getElementById('root')).render(<DashboardViewStateProvider><ScrollView style={{height:'100vh',backgroundColor:'#F1F3EF'}} contentContainerStyle={{paddingHorizontal:20,paddingTop:24,paddingBottom:40}}><HeatingPage/></ScrollView></DashboardViewStateProvider>);`;
// Seasonal synthetic year: more heat in winter, expectation 10 % below actual, colder return on the last day.
const heat = `const view=new URLSearchParams(location.search).get('state')||'normal';
const today=new Date();today.setUTCHours(12,0,0,0);const days=Math.round((+today-Date.UTC(today.getUTCFullYear(),0,1,12))/864e5);
const iso=i=>new Date(Date.UTC(today.getUTCFullYear(),0,1+i)).toISOString().slice(0,10);
const readings=Array.from({length:days},(_,i)=>{const season=Math.cos((i-15)/365*2*Math.PI);const kwh=Math.max(8,48+38*season+((i*7)%11)-5);
 return {from:iso(i),to:iso(i),kwh,expectedKwh:Math.max(8,(48+38*season)*0.92),heatingWaterM3:null,coolingC:null,flowC:62+6*season,returnC:i===days-1?40:33+3*season+((i*3)%4)/2};});
const history={supplier:'sonderborg-varme',installation:'123456/1',year:String(today.getUTCFullYear()),fetchedAt:new Date().toISOString(),readings,
 summary:{actualKwh:readings.reduce((s,r)=>s+r.kwh,0),expectedYearKwh:17200},customer:{customerNumber:'123456',consumerNumber:'77',installationNumber:'2',meterNumber:'Meter-123',address:'Varmevej 1',postalCode:'6400',city:'Sønderborg'}};
const heat={histories:view==='normal'?[history]:[],loading:view==='loading',connected:view==='loading'?null:view!=='disconnected',error:'',username:'',password:'',setUsername(){},setPassword(){},refresh:async()=>{},login:async()=>false};
export function useEforsyning(){return heat;}`;
const bundle = await build({ stdin:{contents:entry,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',jsx:'automatic',format:'iife',mainFields:['browser','module','main'],resolveExtensions:['.web.tsx','.web.ts','.web.js','.tsx','.ts','.js','.json'],define:{'process.env.NODE_ENV':'"production"',__DEV__:'false',global:'globalThis'},logLevel:'error',plugins:[{name:'synthetic-only',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:resolve('node_modules/react-native-web/dist/index.js')}));
  b.onResolve({filter:/\/useEforsyning$/},()=>({path:'heat',namespace:'fixture'}));
  b.onResolve({filter:/^expo-haptics$/},()=>({path:'haptics',namespace:'fixture'}));
  b.onResolve({filter:/^@react-native-async-storage\/async-storage$/},()=>({path:'storage',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},a=>({loader:'js',contents:a.path==='heat'?heat:a.path==='haptics'?'export const selectionAsync=async()=>{};export const impactAsync=async()=>{};export const ImpactFeedbackStyle={};':'export default {getItem:async()=>null,setItem:async()=>{}};'}));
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
try{
  await mkdir(outDir,{recursive:true});
  const result={};
  for(const [state,width] of [['normal',390],['normal',320],['loading',390],['disconnected',390]]){
    const context=await browser.newContext({viewport:{width,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(origin)?route.continue():route.abort());
    const page=await context.newPage(), errors=[];
    page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
    await page.goto(`${origin}/?state=${state}`); await page.getByText('Varme',{exact:true}).first().waitFor();
    await page.evaluate(()=>document.fonts.ready); await page.waitForTimeout(700);
    const full=await page.evaluate(()=>{const s=[...document.querySelectorAll('div')].find(d=>getComputedStyle(d).overflowY==='auto'||getComputedStyle(d).overflowY==='scroll');return s?s.scrollHeight:844;});
    await page.setViewportSize({width,height:Math.min(5000,full+40)}); await page.waitForTimeout(300);
    const name=`${state}-${width}`;
    if(state==='normal'&&width===390){
      // Choose a bar in the usage chart and a point in the temperature chart.
      const bars=page.getByRole('button',{name:/: brugt /}); await bars.nth(Math.max(0,(await bars.count())-3)).click();
      const temps=page.getByRole('button',{name:/: fremløb /}); await temps.nth(2).click(); await page.waitForTimeout(300);
      await page.getByRole('button',{name:'Kundeoplysninger'}).click(); await page.waitForTimeout(300);
      result.selected=(await page.getByTestId('heat-usage').innerText()).split('\n').slice(0,10).join(' | ');
    }
    await page.screenshot({path:`${outDir}/${name}.png`,fullPage:true});
    result[name]={errors,overflow:await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),height:full,text:(await page.locator('#root').innerText()).split('\n').slice(0,14).join(' | ')};
    await context.close();
  }
  console.log(JSON.stringify(result,null,1));
}finally{await browser.close();server.close();}
