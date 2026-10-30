import{readFile,writeFile,mkdir,copyFile}from'node:fs/promises';
import{deflateSync}from'node:zlib';
import{createHash}from'node:crypto';
import{resolve}from'node:path';
import{pathToFileURL}from'node:url';
const{chromium}=await import(pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE??'C:/Users/mbm/AppData/Local/npm-cache/_npx/420ff84f11983ee5/node_modules/playwright/index.mjs')).href);
const sources={icon:await readFile('assets/brand/huslyg-app-icon.svg','utf8'),foreground:await readFile('assets/brand/huslyg-adaptive-foreground.svg','utf8'),mark:await readFile('assets/brand/huslyg-mark.svg','utf8')};
function crc32(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(t,d){const n=Buffer.from(t),l=Buffer.alloc(4),c=Buffer.alloc(4);l.writeUInt32BE(d.length);c.writeUInt32BE(crc32(Buffer.concat([n,d])));return Buffer.concat([l,n,d,c]);}
function rgb(w,h,rgba){const head=Buffer.alloc(13),scan=Buffer.alloc((w*3+1)*h);head.writeUInt32BE(w);head.writeUInt32BE(h,4);head[8]=8;head[9]=2;for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let c=0;c<3;c++)scan[y*(w*3+1)+1+x*3+c]=rgba[(y*w+x)*4+c];return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',head),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);}
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH??'C:/Program Files/Google/Chrome/Application/chrome.exe'}),page=await browser.newPage();
const outputs=[];
async function render(svg,file,width,height,{opaque=false,round=false,webp=false}={}){
 const result=await page.evaluate(async({svg,width,height,opaque,round,webp})=>{const i=new Image();i.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg)));await i.decode();const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(round){ctx.beginPath();ctx.arc(width/2,height/2,width/2,0,Math.PI*2);ctx.clip();}if(opaque){ctx.fillStyle='#E8DFF4';ctx.fillRect(0,0,width,height);}ctx.drawImage(i,0,0,width,height);const bytes=ctx.getImageData(0,0,width,height).data;let raw='';for(let j=0;j<bytes.length;j+=8192)raw+=String.fromCharCode(...bytes.subarray(j,j+8192));let outside=0;if(!opaque&&!webp)for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(bytes[(y*width+x)*4+3]&&Math.hypot(x+.5-width/2,y+.5-height/2)>width*33/108)outside++;return{rgba:btoa(raw),encoded:c.toDataURL(webp?'image/webp':'image/png',1).split(',')[1],outside};},{svg,width,height,opaque,round,webp});
 if(file.includes('adaptive-foreground')&&result.outside)throw Error('Foreground outside adaptive safe circle');
 const bytes=opaque&&!webp?rgb(width,height,Buffer.from(result.rgba,'base64')):Buffer.from(result.encoded,'base64');await writeFile(file,bytes);outputs.push({file,width,height,format:webp?'WebP':opaque?'RGB PNG without alpha':'RGBA PNG',sha256:createHash('sha256').update(bytes).digest('hex')});
}
try{
 await mkdir('store/listing-v2',{recursive:true});
 for(const file of['assets/brand/huslyg-app-icon.png','assets/brand/huslyg-ios-icon.png'])await render(sources.icon,file,1024,1024,{opaque:true});
 await render(sources.foreground,'assets/brand/huslyg-adaptive-foreground.png',1024,1024);
 await render(sources.mark,'assets/brand/huslyg-mark.png',1024,1024);
 await render(sources.icon,'store/assets/google-play-icon.png',512,512,{opaque:true});
 for(const path of['store/listing/google-play/icon.png','store/listing-v2/google-play/icon.png'])await copyFile('store/assets/google-play-icon.png',path);
 await mkdir('store/listing-v2/app-store',{recursive:true});await copyFile('assets/brand/huslyg-ios-icon.png','store/listing-v2/app-store/icon.png');
 // Preserve each existing Android resource's dimensions and format. Do not run
 // prebuild here: the local test package must retain its installed identity.
 for(const density of['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi'])for(const name of['ic_launcher','ic_launcher_round','ic_launcher_foreground']){
  const file=`android/app/src/main/res/mipmap-${density}/${name}.webp`,bytes=await readFile(file);
  const size=await page.evaluate(async src=>{const im=new Image();im.src='data:image/webp;base64,'+src;await im.decode();return[im.width,im.height];},bytes.toString('base64'));
  const fore=name==='ic_launcher_foreground';await render(fore?sources.foreground:sources.icon,file,...size,{opaque:!fore&&name!=='ic_launcher_round',round:name==='ic_launcher_round',webp:true});
 }
 // Keep the local native launch mark consistent with the configured Expo mark.
 for(const density of['mdpi','hdpi','xhdpi','xxhdpi','xxxhdpi']){
  const file=`android/app/src/main/res/drawable-${density}/splashscreen_logo.png`,b=await readFile(file);await render(sources.mark,file,b.readUInt32BE(16),b.readUInt32BE(20));
 }
 const png='data:image/png;base64,'+(await readFile('assets/brand/huslyg-app-icon.png')).toString('base64');
 await page.setViewportSize({width:1400,height:850});await page.setContent(`<!doctype html><style>*{box-sizing:border-box}body{margin:0;background:#F8F5FC;color:#453650;font-family:Georgia,serif;height:850px;padding:70px;display:flex;align-items:center;gap:95px}.big{width:460px;height:460px;object-fit:cover;border-radius:105px;box-shadow:0 28px 55px #45365018}h1{font-size:68px;font-weight:400;line-height:1.02;letter-spacing:-2px;margin:0 0 30px}p{font:22px/1.5 Arial,sans-serif;color:#75677D;margin:0}.sizes{display:flex;align-items:center;gap:25px;margin-top:45px}.sizes img{border-radius:22%}.label{font:16px Arial,sans-serif;color:#8D7E96;letter-spacing:2px;margin-bottom:24px}</style><img class="big" src="${png}"><main><div class="label">HUSLYG · APP ICON</div><h1>A little softer.<br>A little simpler.</h1><p>Soft lavender. Dark plum.<br>One clear house symbol.</p><div class="sizes">${[96,64,48,32].map(n=>`<img width="${n}" height="${n}" src="${png}">`).join('')}</div></main>`);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));await page.screenshot({path:'store/listing-v2/icon-preview.png'});
 // Updating just the icon must not invalidate the rest of the artwork manifest.
 for(const base of['store/listing','store/listing-v2']){const p=base+'/asset-manifest.json';const m=JSON.parse(await readFile(p,'utf8'));const bytes=await readFile(base+'/google-play/icon.png');const a=m.assets.find(x=>x.file.replaceAll('\\','/')===base+'/google-play/icon.png');if(a)Object.assign(a,{sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length,width:512,height:512});await writeFile(p,JSON.stringify(m,null,2)+'\n');}
 await writeFile('store/listing-v2/icon-verification.json',JSON.stringify({background:'#E8DFF4',foreground:'#453650',roof:'#746080',design:'Two separate soft filled shapes; negative-space arched doorway; no outline strokes',adaptiveSafeCircleVerified:true,outputs,installedOnPhone:false,uploadedToStore:false},null,2)+'\n');console.log(JSON.stringify({generated:outputs.length,adaptiveSafeCircleVerified:true,background:'#E8DFF4',foreground:'#453650'}));
 const galleryPath='store/listing-v2/index.html';let gallery=await readFile(galleryPath,'utf8');if(!gallery.includes('icon-preview.png'))gallery=gallery.replace('<section><h2>Banner</h2>','<section><h2>App icon</h2><a href="google-play/icon.png"><img src="icon-preview.png" alt="Huslyg: simple dark plum house on soft lavender"></a></section><section><h2>Banner</h2>');await writeFile(galleryPath,gallery);
}finally{await browser.close();}
