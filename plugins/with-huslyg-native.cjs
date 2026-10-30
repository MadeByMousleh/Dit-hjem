const {withAndroidManifest,withGradleProperties,withMainActivity,withInfoPlist}=require('expo/config-plugins');
const metadata={firebase_messaging_auto_init_enabled:'false',firebase_analytics_collection_enabled:'false',google_analytics_adid_collection_enabled:'false'};
function configureAndroidManifest(manifest){
 const app=manifest.application?.[0];if(!app)throw Error('Huslyg: Android application missing.');
 app.$['android:usesCleartextTraffic']='false';
 app['meta-data']??=[];
 for(const [name,value]of Object.entries(metadata)){
  let item=app['meta-data'].find(v=>v.$['android:name']===name);
  if(!item){item={$:{'android:name':name}};app['meta-data'].push(item);}
  item.$['android:value']=value;item.$['tools:replace']='android:value';
 }
 manifest.$??={};manifest.$['xmlns:tools']='http://schemas.android.com/tools';return manifest;
}
function configureGradleProperties(properties){
 return [...properties.filter(p=>p.key!=='AsyncStorage_db_size_in_MB'),{type:'property',key:'AsyncStorage_db_size_in_MB',value:'64'}];
}
function configureMainActivity(contents){
 if(contents.includes('override fun onNewIntent(')){
  if(!/override fun onNewIntent\([^)]*\)\s*\{[^}]*setIntent\(intent\)/s.test(contents))throw Error('Huslyg: existing intent handler must preserve setIntent(intent).');
  return contents;
 }
 const declaration=/class MainActivity\s*:\s*ReactActivity\(\)\s*\{/;
 if(!declaration.test(contents))throw Error('Huslyg: MainActivity template changed; preserve the return-link intent hook before release.');
 return contents.replace(declaration,match=>match+'\n  override fun onNewIntent(intent: android.content.Intent) {\n    setIntent(intent)\n    super.onNewIntent(intent)\n  }\n');
}
function withHuslygNative(config){
 config=withAndroidManifest(config,c=>{c.modResults.manifest=configureAndroidManifest(c.modResults.manifest);return c;});
 config=withGradleProperties(config,c=>{c.modResults=configureGradleProperties(c.modResults);return c;});
 config=withMainActivity(config,c=>{if(c.modResults.language!=='kt')throw Error('Huslyg: Kotlin MainActivity required.');c.modResults.contents=configureMainActivity(c.modResults.contents);return c;});
 return withInfoPlist(config,c=>{
  c.modResults.FirebaseMessagingAutoInitEnabled=false;
  c.modResults.FIREBASE_ANALYTICS_COLLECTION_ENABLED=false;
  c.modResults.GOOGLE_ANALYTICS_IDFV_COLLECTION_ENABLED=false;
  c.modResults.NSAppTransportSecurity={...c.modResults.NSAppTransportSecurity,NSAllowsArbitraryLoads:false};
  return c;
 });
}
module.exports=withHuslygNative;
module.exports.configureAndroidManifest=configureAndroidManifest;
module.exports.configureGradleProperties=configureGradleProperties;
module.exports.configureMainActivity=configureMainActivity;
