import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {deflateSync} from 'node:zlib';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=new URL('../',import.meta.url);
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE?pathToFileURL(resolve(process.env.PLAYWRIGHT_MODULE)).href:'playwright');
// Store icons must be RGB PNGs without even an unused alpha channel.
function crc32(bytes){let crc=0xffffffff;for(const byte of bytes){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),length=Buffer.alloc(4),crc=Buffer.alloc(4);length.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([length,name,data,crc]);}
function rgbPng(width,height,rgba){
 const scanlines=Buffer.alloc((width*3+1)*height),header=Buffer.alloc(13);header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);header[8]=8;header[9]=2;
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)for(let c=0;c<3;c++)scanlines[y*(width*3+1)+1+x*3+c]=rgba[(y*width+x)*4+c];
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(scanlines)),chunk('IEND',Buffer.alloc(0))]);
}
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})});
try{
 const page=await browser.newPage();await mkdir(new URL('store/assets/',root),{recursive:true});
 const jobs=[['assets/brand/huslyg-app-icon.svg','assets/brand/huslyg-ios-icon.png',1024,1024,'#E8DFF4'],['assets/brand/huslyg-app-icon.svg','store/assets/google-play-icon.png',512,512,'#E8DFF4'],['store/assets/feature-graphic.svg','store/assets/google-play-feature-graphic.png',1024,500,'#F5F5F2']];
 for(const [source,destination,width,height,background]of jobs){
  const svg=await readFile(new URL(source,root),'utf8');
  const bytes=await page.evaluate(async({svg,width,height,background})=>{const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(unescape(encodeURIComponent(svg)));await image.decode();const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');ctx.fillStyle=background;ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);const data=ctx.getImageData(0,0,width,height).data;let binary='';for(let i=0;i<data.length;i+=8192)binary+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(binary);},{svg,width,height,background});
  await writeFile(new URL(destination,root),rgbPng(width,height,Buffer.from(bytes,'base64')));console.log(JSON.stringify({asset:destination,width,height,format:'RGB PNG, no alpha'}));
 }
}finally{await browser.close();}
