// App Store artwork built around actual app captures. No fabricated app controls.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {appStoreArtwork} from './lib/app-store-artwork.mjs';
const {chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE??'C:/Users/mbm/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs')).href);
const base='store/app-store-release';
const formats=[['iphone-6.9',1320,2868,'iphone','APP_IPHONE_67'],['iphone-6.5',1242,2688,'iphone','APP_IPHONE_65'],['iphone-6.3',1206,2622,'iphone','APP_IPHONE_61'],['ipad-13',2064,2752,'ipad','APP_IPAD_PRO_3GEN_129'],['ipad-12.9',2048,2732,'ipad','APP_IPAD_PRO_129']];
const requestedFormats=process.env.STORE_SCREENSHOT_FORMATS?.split(',');
const selectedFormats=requestedFormats?formats.filter(x=>requestedFormats.includes(x[0])):formats;
if(!selectedFormats.length)throw Error('No matching screenshot formats');
const slides=[
 {id:'01-overblik',bg:'#E4EBDD',da:['Dit hjem.','Lidt mere overblik.','El, forbrug og hverdag. Samlet ét sted.'],en:['Your home.','A clearer view.','Energy and everyday life, together.']},
 {id:'02-elpriser',bg:'#E3EDEF',da:['Find de','gode timer.','Se elpriserne, og planlæg din hverdag.'],en:['Find the','better hours.','Follow electricity prices and plan ahead.']},
 {id:'03-forbrug',bg:'#F0E5D7',da:['Forstå dit','elforbrug.','Se dine historiske målinger og mønstre.'],en:['Understand','your energy use.','Explore historical readings and patterns.']},
 {id:'04-widgets',bg:'#E8E5EF',da:['Et overblik,','der er dit.','Vælg de kort, du bruger mest i appen.'],en:['Make room','for your routine.','Choose the cards you use most.']},
 {id:'05-familie',bg:'#E7EBDE',da:['Samme hjem.','Hver jeres konto.','Del hjemmets overblik med familien.'],en:['One home.','Your own accounts.','Share your home overview with family.']},
 {id:'06-dine-data',bg:'#E6EBE7',da:['Dine data.','Dine valg.','Hent dine energidata. Find kontosletning.'],en:['Your data.','Your choices.','Export energy data and find account deletion.']},
];
const data=async(file,mime='image/png')=>'data:'+mime+';base64,'+(await readFile(file)).toString('base64');
const sans=await data('public/landing/dm-sans-regular.ttf','font/ttf'),bold=await data('public/landing/dm-sans-bold.ttf','font/ttf');
const serif=await data('node_modules/@expo-google-fonts/fraunces/400Regular/Fraunces_400Regular.ttf','font/ttf');
const fonts=`@font-face{font-family:DM;src:url(${sans})}@font-face{font-family:DM;src:url(${bold});font-weight:700}@font-face{font-family:Fraunces;src:url(${serif});font-weight:400}`;
const esc=x=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const evidence=JSON.parse(await readFile(base+'/source-captures/evidence.json','utf8'));
if(evidence.errors.length)throw Error('Capture reported browser errors');
const assets=[];
const browser=await chromium.launch({channel:'chrome',headless:true});
try{
 const page=await browser.newPage({deviceScaleFactor:1});
 for(const locale of ['da','en-US'])for(const [format,width,height,kind,display]of selectedFormats){
  const dir=`${base}/${locale}/${format}`;await mkdir(dir,{recursive:true});
  for(const slide of slides){
   const text=locale==='da'?slide.da:slide.en,src=await data(`${base}/source-captures/${kind}-${slide.id}.png`);
   await page.setViewportSize({width,height});await page.setContent(appStoreArtwork({slide,index:slides.indexOf(slide),locale,width,height,kind,src,fonts}));
   await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(x=>x.decode()));});
   const bytes=await page.screenshot({omitBackground:false});
   if(bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==height||bytes[25]!==2)throw Error('Invalid screenshot dimensions/colour format');
   const file=`${dir}/${slide.id}.png`;await writeFile(file,bytes);
   assets.push({file,locale,format,kind,display,width,height,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),source:`${base}/source-captures/${kind}-${slide.id}.png`});
  }
  console.log('Created '+locale+' '+format+' (6 PNGs)');
 }
 if(requestedFormats){const previous=JSON.parse(await readFile(base+'/manifest.json','utf8'));assets.push(...previous.assets.filter(x=>!requestedFormats.includes(x.format)));}
 const manifest={createdAt:new Date().toISOString(),version:evidence.version,design:'Approved Google Play campaign evolved for App Store: Fraunces, rich pastels, metallic device frames, original decorative artwork',source:evidence.source,syntheticData:true,fictionalDisplayEmail:evidence.fictionalDisplayEmail,nativeDeviceVerified:false,uploaded:false,assets};
 await writeFile(base+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');
 const gallery=`<!doctype html><html lang="da"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Huslyg · App Store</title><style>${fonts}*{box-sizing:border-box}body{margin:0;background:#F1F3EF;color:#1E2F33;font:16px DM}main{max-width:1600px;margin:auto;padding:40px}h1{font-size:46px;letter-spacing:-2px;margin:12px 0}p{line-height:1.6;color:#526367}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:24px}figure{margin:0}img{width:100%;border-radius:15px}figcaption{margin:10px 0 22px}a{color:#2D6A73}@media(max-width:800px){main{padding:20px}.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style><main><h1>Huslyg til App Store</h1><p>Seks billeder pr. format, på dansk og engelsk. Klik for fuld størrelse. Faktiske appskærme med fiktive data, gengivet i React Native Web. Native iOS-udseende er ikke verificeret.</p>${['iphone-6.9','iphone-6.5','iphone-6.3','ipad-13','ipad-12.9'].map(format=>`<h2>${format}</h2><div class="grid">${slides.map(s=>`<figure><a href="da/${format}/${s.id}.png"><img src="da/${format}/${s.id}.png" loading="lazy"></a><figcaption>${s.da[0]} ${s.da[1]} · <a href="en-US/${format}/${s.id}.png">English</a></figcaption></figure>`).join('')}</div>`).join('')}</main></html>`;
 await writeFile(base+'/index.html',gallery);
 for(const [kind,format]of [['iphone','iphone-6.9'],['ipad','ipad-13']]){
  const images=await Promise.all(slides.map(s=>data(`${base}/da/${format}/${s.id}.png`)));
  await page.setViewportSize({width:1620,height:kind==='iphone'?585:378});
  await page.setContent(`<style>body{margin:0;padding:24px;background:#E4EBDD;display:flex;gap:18px}img{width:247px;height:auto;border-radius:9px;align-self:start}</style>${images.map(x=>`<img src="${x}">`).join('')}`);
  await page.evaluate(()=>Promise.all([...document.images].map(x=>x.decode())));
  await page.screenshot({path:`${base}/preview-${kind}.png`,fullPage:true});
 }
 console.log(JSON.stringify({assets:assets.length,formats:formats.length,locales:2,rgbPng:true,nativeDeviceVerified:false}));
}finally{await browser.close();}
