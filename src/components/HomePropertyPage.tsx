import {AppText as Text} from './AppText';
import {LoadingState} from './LoadingState';
import {MessageSkeleton} from './MessageSkeleton';
import {HapticPressable as Pressable} from './HapticPressable';
import {useEffect,useRef,useState,type ReactNode} from 'react';
import {BackHandler,ScrollView,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {AppIcon} from './AppIcon';
import {PageCard,pageCardStyles as p} from './PageCard';
import {houseSummary,bbrHeating as heating,bbrWalls as walls} from '../utils/houseSummary';
import {HomePhotoGallery} from './HomePhotoGallery';
import {HomeParcelDetails} from './HomeParcelDetails';
import {HomeRoofDetails} from './HomeRoofDetails';
import {HomeFloorPlans} from './HomeFloorPlans';
import {homeOverviewKey,peekHomeOverview,readHomeOverview,saveHomeOverview,gridCompanyName} from '../services/home-overview-cache';
import {HomeElectricityCard} from './HomeElectricityCard';
import {useHouseholdSession} from '../hooks/useHouseholdSession';
import {loadProfile} from '../services/storage';
import {API_URL} from '../services/supabase';
import {colors} from '../styles/theme';

type Field={key:string;label:string;value:string};
type Property={addressId:string;address:string;fetchedAt:string;source:string;sections:{title:string;records:{id:string;fields:Field[]}[]}[]};
function value(property:Property|null,section:string,prefix:string){const records=property?.sections.find(s=>s.title===section)?.records;if(records?.length!==1)return undefined;return records[0]?.fields.find(f=>f.key.toLowerCase().startsWith(prefix))?.value;}
function area(text:string|undefined){const n=Number(text);return text!==undefined&&Number.isFinite(n)&&n>=0?n.toLocaleString('da-DK')+' m²':'–';}
export function HomePropertyPage({address,selected,onBack,navigation,gridSupplier}:{address:string;selected:boolean;onBack:()=>void;navigation:ReactNode;gridSupplier?:import('../prices').GridSupplier}){
 const auth=useHouseholdSession(),scroll=useRef<ScrollView>(null);
 const cacheKey=homeOverviewKey(auth.session?.user.id??'',auth.householdId??'',address);
 const initial=peekHomeOverview(cacheKey);
 const [supplierName,setSupplierName]=useState<string|undefined>(initial?.supplierName),[supplierSource,setSupplierSource]=useState<string|undefined>(initial?.supplierSource);
 const [property,setProperty]=useState<Property|null>(initial?.property??null),[loading,setLoading]=useState(false),[error,setError]=useState(''),[revision,setRevision]=useState(0),[location,setLocation]=useState<{x:number;y:number}|null>(initial?.location??null);
 useEffect(()=>{const back=BackHandler.addEventListener('hardwareBackPress',()=>{onBack();return true;});return()=>back.remove();},[onBack]);
 useEffect(()=>{
  let active=true;const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),25000);let cached=peekHomeOverview(cacheKey);
  setProperty(cached?.property??null);setLocation(cached?.location??null);setSupplierName(cached?.supplierName);setSupplierSource(cached?.supplierSource);setError('');setLoading(!cached);
  if(!selected||!address||!auth.session?.user.id)return()=>{active=false;clearTimeout(timer);controller.abort();};
  void(async()=>{
   cached=await readHomeOverview(cacheKey,address)??undefined;
   if(!active)return;
   if(cached){setProperty(cached.property);setLocation(cached.location);setSupplierName(cached.supplierName);setSupplierSource(cached.supplierSource);setLoading(false);if(revision===0&&Date.now()-cached.fetchedAt<86400000)return;}
   const saved=await loadProfile(auth.session!.user.id,auth.session!.user.email??'');if(!active)return;
   let name=saved?.address===address?gridCompanyName(saved.gridSupplierId,saved.gridSupplierName??(saved.gridSupplierId===gridSupplier?.id?gridSupplier?.name:undefined)):undefined;
   let source=name?'Valgt i profil':undefined;
   const loc=saved?.address===address&&Number.isFinite(saved.addressX)&&Number.isFinite(saved.addressY)?{x:saved.addressX!,y:saved.addressY!}:null;
   setLocation(loc);setSupplierName(name);setSupplierSource(source);
   const params=new URLSearchParams({mode:'bbr',q:address});if(saved?.address===address&&saved.addressId)params.set('id',saved.addressId);
   const gridTask=loc?fetch(API_URL+'/api/grid/lookup?'+new URLSearchParams({x:String(loc.x),y:String(loc.y)}),{signal:controller.signal}).then(async response=>{if(!response.ok)return;const grid=await response.json();if(typeof grid.name==='string'&&grid.name.trim()){name=grid.name;source='Adresseopslag \u00b7 ikke m\u00e5lerbekr\u00e6ftet';if(active){setSupplierName(name);setSupplierSource(source);}}}).catch(()=>{}):Promise.resolve();
   const response=await fetch(API_URL+'/api/address/search?'+params,{signal:controller.signal,headers:{Accept:'application/json'}}),result=await response.json();
   if(!response.ok)throw Error(result.error??'Boligoplysninger kunne ikke hentes.');
   if(!Array.isArray(result.sections)||!result.addressId||!result.fetchedAt)throw Error('Boligoplysningerne er endnu ikke tilg\u00e6ngelige.');
   if(active){setProperty(result);setLoading(false);void saveHomeOverview(cacheKey,{v:1,address,property:result,location:loc,supplierName:name,supplierSource:source,fetchedAt:Date.now()});}
   await gridTask;
   if(active)await saveHomeOverview(cacheKey,{v:1,address,property:result,location:loc,supplierName:name,supplierSource:source,fetchedAt:Date.now()});
  })().catch(e=>{if(active)setError(cached?'Kunne ikke opdatere. Viser gemte oplysninger.':e instanceof Error?e.message:'Boligoplysninger kunne ikke hentes.');}).finally(()=>{clearTimeout(timer);if(active)setLoading(false);});
  return()=>{active=false;clearTimeout(timer);controller.abort();};
 },[selected,address,auth.session?.user.id,auth.householdId,revision,gridSupplier?.id,gridSupplier?.name,cacheKey]);
 const find=(section:string,prefix:string)=>value(property,section,prefix),unit=(prefix:string)=>find('Din bolig / enhed',prefix),building=(prefix:string)=>find('Bygningen',prefix);
 const stats=[[unit('enh027')!==undefined?'Boligareal':'Boligareal i bygningen',area(unit('enh027')??building('byg039'))],['Værelser',unit('enh031')??'Ikke oplyst'],['Byggeår',building('byg026')??'Ikke oplyst'],['Etager',building('byg054')??'Ikke oplyst']];
 const details=[...stats,['Varme',heating[building('byg056')??'']??'Ikke oplyst'],['Ydervægge',walls[building('byg032')??'']??'Ikke oplyst'],['Badeværelser',unit('enh066')??'Ikke oplyst'],['Toiletter',unit('enh065')??'Ikke oplyst'],...(building('byg027')&&building('byg027')!=='0'?[['Ombygget',building('byg027')!]]:[])];
 const identity=auth.session?.user.id+':'+auth.householdId+':'+property?.addressId;
 const number=(text:string|undefined)=>{const n=Number(text);return text!==undefined&&Number.isFinite(n)?n:undefined;};
 const summary=property?houseSummary({walls:walls[building('byg032')??''],area:number(unit('enh027')??building('byg039')),year:number(building('byg026')),heating:heating[building('byg056')??''],rebuilt:number(building('byg027'))}):undefined;
 const tiles=[[area(unit('enh027')??building('byg039')),unit('enh027')!==undefined?'Boligareal':'Bygningens areal'],[unit('enh031')??'–','Værelser'],[building('byg026')??'–','Bygget'],[building('byg054')??'–',building('byg054')==='1'?'Etage':'Etager']];
 const rows=[['Varme',heating[building('byg056')??'']],['Ydervægge',walls[building('byg032')??'']],['Badeværelser',unit('enh066')],['Toiletter',unit('enh065')],['Ombygget',building('byg027')&&building('byg027')!=='0'?building('byg027'):undefined]].filter((row):row is [string,string]=>!!row[1]);
 return <SafeAreaView style={s.page} edges={['top']}><ScrollView ref={scroll} contentContainerStyle={s.content}>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Tilbage til Mit hjem" onPress={onBack} hitSlop={8} style={s.back}><AppIcon name="chevron-left" size={22} color={colors.ink}/></Pressable><Text accessibilityRole="header" style={s.title}>Boligen</Text></View>
  {address?<Text style={s.address}>{address}</Text>:null}
  {summary?<Text style={s.message}>{summary}</Text>:loading&&!property?<MessageSkeleton label="Henter oplysninger om din bolig"/>:<View style={s.gap}/>}
  {!selected||!address?<PageCard icon="map-pin" title="Vælg din adresse"><Text style={p.secondary}>Vælg boligens adresse under Profil, så finder vi huset, taget og grunden.</Text></PageCard>:null}
  {error?<PageCard icon="alert-circle" title="Noget gik galt"><Text accessibilityRole="alert" style={p.secondary}>{error}</Text><Pressable accessibilityRole="button" onPress={()=>setRevision(v=>v+1)} style={p.link}><Text style={p.linkText}>Prøv igen</Text></Pressable></PageCard>:null}
  {selected&&location?<HomePhotoGallery key={identity} x={location.x} y={location.y} viewerUrl="https://skraafoto.dataforsyningen.dk/"/>:null}
  {loading&&!property&&selected?<View style={p.card}><LoadingState label="Henter oplysninger om din bolig" rows={3}/></View>:null}
  {selected&&property?<PageCard testID="house-facts" icon="home" title="Huset">
   <View style={s.tiles}>{tiles.map(([value,label])=><View key={label} style={s.tile}><Text style={s.tileValue}>{value}</Text><Text style={s.tileLabel}>{label}</Text></View>)}</View>
   {rows.map(([label,value])=><View key={label} style={s.row}><Text style={s.rowLabel}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>)}
   <Text style={s.source}>Fra BBR. Står der en streg, har BBR ikke et entydigt svar.</Text>
  </PageCard>:null}
  {selected&&property?<HomeRoofDetails key={'roof:'+identity} addressId={property.addressId}/>:null}
  {selected&&property?<HomeParcelDetails key={'parcel:'+identity} addressId={property.addressId}/>:null}
  {auth.householdId?<HomeElectricityCard key={auth.session?.user.id+':'+auth.householdId} supplierName={gridSupplier?.meterVerified||gridSupplier?.resolutionIssue?(gridSupplier.companyName??gridSupplier.name):supplierName} supplierSource={gridSupplier?.resolutionIssue??(gridSupplier?.meterVerified?gridSupplier.evidenceSource:supplierSource)}/>:null}
  {selected&&property&&auth.householdId?<HomeFloorPlans key={'plans:'+identity} householdId={auth.householdId} addressId={property.addressId}/>:null}
 </ScrollView>{navigation}</SafeAreaView>;
}
const s=StyleSheet.create({
 page:{flex:1,backgroundColor:colors.paper},
 content:{paddingHorizontal:20,paddingTop:12,paddingBottom:32,width:'100%',maxWidth:760,alignSelf:'center'},
 header:{flexDirection:'row',alignItems:'center',gap:6,marginLeft:-10},
 back:{width:44,height:44,alignItems:'center',justifyContent:'center'},
 title:{fontFamily:'Nunito_600SemiBold',fontSize:30,lineHeight:38,color:colors.ink},
 address:{fontFamily:'Nunito_600SemiBold',fontSize:15,lineHeight:20,color:colors.muted,marginTop:2},
 message:{fontFamily:'Nunito_600SemiBold',fontSize:17,lineHeight:24,color:colors.ink,marginTop:12,marginBottom:24},
 gap:{height:20},
 tiles:{flexDirection:'row',flexWrap:'wrap',gap:10},
 tile:{flexGrow:1,flexBasis:'40%',backgroundColor:colors.paper,borderRadius:18,padding:14,gap:2},
 tileValue:{fontFamily:'Nunito_700Bold',fontSize:24,lineHeight:30,color:colors.ink,fontVariant:['tabular-nums']},
 tileLabel:{fontFamily:'Nunito_600SemiBold',fontSize:13,lineHeight:18,color:colors.muted},
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16,minHeight:44,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.line},
 rowLabel:{fontFamily:'Nunito_600SemiBold',fontSize:15,color:colors.muted},
 rowValue:{fontFamily:'Nunito_700Bold',fontSize:15,color:colors.ink,flexShrink:1,textAlign:'right'},
 source:{fontFamily:'Nunito_500Medium',fontSize:13,lineHeight:18,color:colors.muted},
});
