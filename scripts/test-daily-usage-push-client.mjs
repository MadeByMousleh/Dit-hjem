import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';

const fixture = {
  owner: {userId: 'u', householdId: 'h'}, token: null, granted: true, actions: [], promptCount: 0,
  notifications: {
    AndroidImportance: {DEFAULT:3}, setNotificationChannelAsync: async()=>{},
    getPermissionsAsync: async()=>({granted:fixture.granted}),
    requestPermissionsAsync: async()=>{fixture.promptCount++;return {granted:fixture.granted};},
    getExpoPushTokenAsync: async()=>({data:'ExpoPushToken[synthetic_device_123456]'}),
  },
};
const stubs = {
  'react-native': `export const Platform={OS:'android'};`,
  'expo': `export const isRunningInExpoGo=()=>false;`,
  'expo-constants': `export default {easConfig:{projectId:'synthetic'}};`,
  '@react-native-async-storage/async-storage': `export default {getItem:async()=>fixture.token,setItem:async(k,v)=>{fixture.token=v},removeItem:async()=>{fixture.token=null}};`,
  './supabase': `export const API_URL='https://example.invalid';export const getSupabase=async()=>({auth:{getSession:async()=>({data:{session:{access_token:'fixture'}}})}});`,
  './notification-session': `export const getNotificationSession=()=>fixture.owner;`,
  'expo-notifications': `export const AndroidImportance=fixture.notifications.AndroidImportance;export const setNotificationChannelAsync=(...a)=>fixture.notifications.setNotificationChannelAsync(...a);export const getPermissionsAsync=()=>fixture.notifications.getPermissionsAsync();export const requestPermissionsAsync=()=>fixture.notifications.requestPermissionsAsync();export const getExpoPushTokenAsync=()=>fixture.notifications.getExpoPushTokenAsync();`,
};
const built = await build({entryPoints:['src/services/daily-usage-push.ts'],bundle:true,platform:'node',format:'cjs',write:false,plugins:[{name:'fixtures',setup(b){b.onResolve({filter:/.*/},args=>args.path in stubs?{path:args.path,namespace:'fixture'}:undefined);b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:stubs[args.path],loader:'js'}));}}]});
const module={exports:{}};
vm.runInNewContext(built.outputFiles[0].text,{module,exports:module.exports,fixture,console,fetch:async(url,options)=>{
  const body=JSON.parse(options.body); fixture.actions.push(body.action);
  if(fixture.fail)throw Error('offline');
  if(fixture.afterSend)fixture.afterSend(body);
  return {ok:true,json:async()=>({enabled:body.action!=='disable'})};
}});
const api=module.exports;
await api.registerDailyUsagePush('h');
assert.deepEqual(fixture.actions,['enable']); assert(fixture.token);
await api.disableDailyUsagePush(); assert.equal(fixture.token,null);
assert.deepEqual(fixture.actions,['enable','disable']);
fixture.granted=false;
await assert.rejects(api.registerDailyUsagePush('h'),/Tillad/);
assert.equal(fixture.promptCount,1);
assert.equal(fixture.actions.length,2);
fixture.granted=true;
fixture.notifications.getExpoPushTokenAsync=async()=>{fixture.owner={userId:'u',householdId:'other'};return {data:'ExpoPushToken[synthetic_device_123456]'};};
await assert.rejects(api.registerDailyUsagePush('h'),/ændret/);
assert.equal(fixture.actions.length,2,'stale owner cannot register');
fixture.owner={userId:'u',householdId:'h'};
fixture.notifications.getExpoPushTokenAsync=async()=>({data:'ExpoPushToken[synthetic_device_123456]'});
fixture.afterSend=body=>{if(body.action==='enable')fixture.owner={userId:'u',householdId:'other'};};
await assert.rejects(api.registerDailyUsagePush('h'),/ændret/);
assert.deepEqual(fixture.actions.slice(-2),['enable','disable'],'owner change during request revokes the registration');
fixture.afterSend=null; fixture.owner={userId:'u',householdId:'h'};
await Promise.all([api.registerDailyUsagePush('h'),api.disableDailyUsagePush()]);
assert.deepEqual(fixture.actions.slice(-2),['enable','disable'],'logout queues after in-flight registration');
assert.equal(fixture.token,null);
fixture.token='ExpoPushToken[synthetic_device_123456]';fixture.fail=true;
await assert.rejects(api.disableDailyUsagePush(),/offline/);
assert(fixture.token,'failed revoke preserves token for retry');
fixture.fail=false;fixture.granted=false;
await api.refreshDailyUsagePush('h');
assert.equal(fixture.promptCount,1,'background reconciliation never prompts');
assert.equal(fixture.token,null,'permission revocation disables server notifications');
console.log('PASS native registration, permission denial, owner changes, logout serialization, failed revoke and foreground permission reconciliation');
