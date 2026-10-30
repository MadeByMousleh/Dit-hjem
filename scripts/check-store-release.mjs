import {readFile,access} from 'node:fs/promises';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const json=async file=>JSON.parse(await readFile(resolve(root,file),'utf8'));
export async function checkStoreRelease({requireProject=false,release=false,cloud=false,online=false}={}){
 const app=(await json('app.json')).expo,eas=await json('eas.json'),errors=[],pending=[];
 const check=(ok,message)=>{if(!ok)errors.push(message);};
 check(app.name==='Huslyg','Appnavnet skal være Huslyg.');
 check(app.android.package==='dk.huslyg.app','Android-pakken skal matche ejerens nye Play Console-app: dk.huslyg.app.');
 check(app.ios.bundleIdentifier==='dk.dithjem.stromblik','iOS-ID skal matche den allerede oprettede App Store Connect-app.');
 check(/^\d+\.\d+\.\d+$/.test(app.version),'Appversionen er ugyldig.');
 check(eas.cli.appVersionSource==='remote'&&eas.build.production.autoIncrement===true,'Butiksbuilds skal bruge automatisk remote buildnummer.');
 const profile=eas.build.production;
 check(profile.distribution==='store'&&profile.credentialsSource==='remote','Butiksbuilds skal bruge store-distribution og EAS-signering.');
 check(profile.android.buildType==='app-bundle','Google Play kræver AAB.');
 check(profile.ios.image==='macos-sequoia-15.6-xcode-26.0','Brug den validerede SDK 54/Xcode 26-buildimage.');
 check(profile.env.EXPO_PUBLIC_API_URL==='https://dit-hjem-five.vercel.app'&&profile.env.EXPO_NO_DOTENV==='1','Butiksbuild skal have eksplicit produktions-HTTPS-API uden lokale .env-filer.');
 check(eas.submit.production.android.track==='internal'&&eas.submit.production.android.releaseStatus==='draft','Første Play-upload skal være et internt udkast.');
 const plugins=app.plugins.map(p=>Array.isArray(p)?p[0]:p),properties=app.plugins.find(p=>Array.isArray(p)&&p[0]==='expo-build-properties')?.[1];
 check(properties?.android?.targetSdkVersion>=36&&properties.android.compileSdkVersion>=36,'Android target/compile SDK skal være mindst 36.');
 for(const name of ['expo-secure-store','expo-image-picker','expo-splash-screen','./plugins/with-huslyg-native.cjs'])check(plugins.includes(name),'Mangler native plugin: '+name);
 for(const permission of ['READ_EXTERNAL_STORAGE','WRITE_EXTERNAL_STORAGE','SYSTEM_ALERT_WINDOW','RECORD_AUDIO'])check(app.android.blockedPermissions.includes('android.permission.'+permission),'Unødvendig tilladelse skal være blokeret: '+permission);
 const entry=await readFile(resolve(root,'App.tsx'),'utf8'),screen=await readFile(resolve(root,'src/screens/AppScreen.tsx'),'utf8');
 check(entry.includes('./src/screens/AppScreen'),'Native app-entry må ikke åbne landingssiden.');check(/const FORCE_ONBOARDING_PREVIEW\s*=\s*false/.test(screen),'Tvungen onboarding-preview skal være slået fra.');
 for(const asset of [app.icon,app.ios.icon,app.android.adaptiveIcon.foregroundImage])try{await access(resolve(root,asset));}catch{errors.push('Mangler butiksgrafik: '+asset);}
 const icon=await readFile(resolve(root,app.ios.icon)).catch(()=>null);if(icon)check(icon.readUInt32BE(16)===1024&&icon.readUInt32BE(20)===1024&&icon[25]===2,'iOS-ikonet skal være 1024×1024 RGB uden alfakanal.');
 const ignore=await readFile(resolve(root,'.easignore'),'utf8');for(const rule of ['.git','.env','.env*','secrets/','credentials.json','**/*.jks','**/*.p8','.tmp/','side-projects/','/android/','/ios/'])check(ignore.split(/\r?\n/).includes(rule),'EAS-arkivfilter mangler '+rule);
 const project=app.extra?.eas?.projectId,hasProject=typeof project==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(project);
 if(!hasProject)(requireProject||cloud?errors:pending).push('Expo-projekt mangler: kør npm run store:login og npm run store:setup.');
 if(cloud){check(process.env.HUSLYG_STORE_BUILD==='1','EAS-build mangler store-profil.');check(process.env.EXPO_PUBLIC_API_URL===profile.env.EXPO_PUBLIC_API_URL&&process.env.EXPO_NO_DOTENV==='1','EAS-miljø afviger fra den validerede produktionskonfiguration.');}
 if(!cloud){
  const status=await json('store/release-status.json');
  if(!status.privacyPolicyUrl)pending.push('Endelig offentlig privatlivspolitik mangler; det eksisterende juridiske udkast er ikke en gældende politik.');
  for(const [name,done]of Object.entries(status.releaseChecks))if(done!==true)pending.push('Åbent releasepunkt: '+name);
  if(app.ios.config?.usesNonExemptEncryption===false&&!status.releaseChecks.appleEncryptionClassificationReviewed)errors.push('Appens egen kryptering må ikke erklæres undtaget uden den konkrete Apple-afklaring.');
  if(online){
   for(const path of ['/kontakt.html','/slet-konto.html']){const r=await fetch('https://huslyg.dk'+path,{signal:AbortSignal.timeout(15000)});check(r.status===200,'Offentlig butiksside svarer ikke: '+path);}
   const r=await fetch(profile.env.EXPO_PUBLIC_API_URL+'/api/auth/config',{signal:AbortSignal.timeout(15000)}),body=await r.json();check(r.ok&&body.url?.includes('arkpfdsglgufnnukader'),'Produktions-API peger ikke på den forventede Auth-instans.');
   if(status.privacyPolicyUrl){const r=await fetch(status.privacyPolicyUrl,{signal:AbortSignal.timeout(15000)});check(r.status===200,'Privatlivspolitikkens URL skal svare 200.');}
  }
 }
 return {configurationReady:errors.length===0,projectConfigured:hasProject,storeReleaseReady:!cloud&&errors.length===0&&pending.length===0,errors,pending,scope:'Configuration and explicitly recorded checks; not remote account verification, a signed AAB/IPA, device verification or store approval',failed:errors.length>0||(release&&pending.length>0)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const flags=new Set(process.argv.slice(2));const report=await checkStoreRelease({requireProject:flags.has('--build'),release:flags.has('--release'),cloud:flags.has('--cloud'),online:flags.has('--online')});console.log(JSON.stringify(report,null,2));if(report.failed)process.exitCode=1;
}
