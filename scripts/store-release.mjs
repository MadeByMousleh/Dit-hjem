import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {checkStoreRelease} from './check-store-release.mjs';
import {assertStoreBuildMatches} from './lib/store-build-check.mjs';
const [action,...args]=process.argv.slice(2);let platform='all',id,autoSubmit=false;
for(let i=0;i<args.length;i++){
 if(args[i]==='--platform'&&['all','android','ios'].includes(args[i+1]))platform=args[++i];
 else if(args[i]==='--id'&&/^[a-f0-9-]{36}$/i.test(args[i+1]??''))id=args[++i];
 else if(args[i]==='--auto-submit')autoSubmit=true;
 else throw Error('Ukendt argument. Brug --platform all|android|ios og ved upload --id <testet EAS-build-id>.');
}
if(!['build','submit'].includes(action))throw Error('Brug npm run store:build eller npm run store:submit.');
if(action==='submit'&&autoSubmit)throw Error('--auto-submit bruges kun sammen med store:build.');
if(action==='build'&&id)throw Error('--id bruges kun til upload af et konkret testet build.');
if(action==='submit'&&(platform==='all'||!id))throw Error('Upload ét konkret testet build: npm run store:submit -- --platform android|ios --id <EAS-build-id>.');
const report=await checkStoreRelease({requireProject:true,release:autoSubmit,online:autoSubmit});
if(report.failed){console.error(JSON.stringify(report,null,2));process.exit(1);}
const npm=process.env.npm_execpath;if(!npm)throw Error('Kør via npm run store:build/store:submit.');
if(action==='submit'){
 const app=JSON.parse(await readFile(new URL('../app.json',import.meta.url),'utf8')).expo;
 const raw=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[npm,'exec','--yes','--package=eas-cli@27.1.0','--','eas','build:view',id,'--json'],{stdio:['ignore','pipe','pipe'],env:{...process.env,EXPO_NO_DOTENV:'1'}});
  let output='';child.stdout.on('data',data=>{output+=data;if(output.length>4000000)child.kill();});
  child.on('error',()=>reject(Error('EAS-buildoplysninger kunne ikke hentes.')));
  child.on('exit',code=>code===0?resolve(output):reject(Error('EAS-buildoplysninger kunne ikke verificeres; ingen upload startet.')));
 });
 assertStoreBuildMatches(JSON.parse(raw),{platform,projectId:app.extra.eas.projectId,appIdentifier:platform==='android'?app.android.package:app.ios.bundleIdentifier});
}
const command=['exec','--yes','--package=eas-cli@27.1.0','--','eas',action,'--platform',platform,'--profile','production',...(id?['--id',id]:[]),...(autoSubmit?['--auto-submit']:[])];
const child=spawn(process.execPath,[npm,...command],{stdio:'inherit',env:{...process.env,EXPO_NO_DOTENV:'1'}});child.on('error',()=>{console.error('EAS kunne ikke startes.');process.exitCode=1;});child.on('exit',code=>{process.exitCode=code??1;});
