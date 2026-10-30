import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {checkStoreRelease} from './check-store-release.mjs';
import {assertStoreBuildMatches} from './lib/store-build-check.mjs';
const expected={platform:'android',projectId:'huslyg-project',appIdentifier:'dk.huslyg.app'};
const correct={status:'FINISHED',platform:'ANDROID',app:{id:'huslyg-project'},appIdentifier:'dk.huslyg.app'};
assert.doesNotThrow(()=>assertStoreBuildMatches(correct,expected));
for(const change of [{appIdentifier:'dk.dithjem.stromblik'},{status:'IN_PROGRESS'},{platform:'IOS'},{app:{id:'another-project'}}])assert.throws(()=>assertStoreBuildMatches({...correct,...change},expected));
const normal=await checkStoreRelease({requireProject:true});assert(normal.configurationReady);assert(normal.projectConfigured);assert.equal(normal.storeReleaseReady,false);assert.equal(normal.failed,false);
const release=await checkStoreRelease({release:true});assert(release.failed);assert(release.pending.some(p=>p.includes('appleEncryption')),'Publishing a policy must not approve unresolved export encryption');
const original={...process.env};
try{
 process.env.HUSLYG_STORE_BUILD='1';process.env.EXPO_NO_DOTENV='1';process.env.EXPO_PUBLIC_API_URL='https://dit-hjem-five.vercel.app';
 const cloud=await checkStoreRelease({cloud:true});assert(cloud.configurationReady);assert.equal(cloud.storeReleaseReady,false,'Cloud preinstall checks do not attest store compliance');
 process.env.EXPO_PUBLIC_API_URL='http://localhost:8787';const wrong=await checkStoreRelease({cloud:true});assert(wrong.failed);assert(wrong.errors.some(e=>e.includes('miljø')));
}finally{for(const key of ['HUSLYG_STORE_BUILD','EXPO_NO_DOTENV','EXPO_PUBLIC_API_URL'])if(original[key]===undefined)delete process.env[key];else process.env[key]=original[key];}
for(const args of [['submit','--platform','android'],['build','--platform','unknown'],['submit','--auto-submit'],['build','--id','00000000-0000-0000-0000-000000000000']]){const r=spawnSync(process.execPath,['scripts/store-release.mjs',...args],{encoding:'utf8'});if(r.error)throw r.error;assert.notEqual(r.status,0);assert(!r.stdout.includes('Uploading'));}
console.log('PASS: build-ready versus release-ready distinction, cloud configuration only, wrong backend rejection and exact-build upload argument guards. No builds or submissions started.');
