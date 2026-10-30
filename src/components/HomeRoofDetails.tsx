import {AppText as Text} from './AppText';
import {LoadingState} from './LoadingState';
import {PageCard,pageCardStyles as p} from './PageCard';
import {readHomeDetail,saveHomeDetail} from '../services/home-overview-cache';
import {HapticPressable as Pressable} from './HapticPressable';
import {useEffect,useState} from 'react';
import {ActivityIndicator,StyleSheet,View} from 'react-native';
import {homeInsight,type HomeGeometry,type HomeHeights} from '../services/home-insights';
import {getHouseLidarModel} from '../utils/homeLidarModel';
import {estimateRasterRoof,triangleRoofEstimate,type RoofEstimate} from '../utils/roof-area';
import {colors} from '../styles/theme';
type Roof={id:string;material:string;estimate:RoofEstimate|null};
export function HomeRoofDetails({addressId}:{addressId:string}){
 const [roofs,setRoofs]=useState<Roof[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
 useEffect(()=>{let active=true;setLoading(true);setError('');setRoofs([]);
  void (async()=>{
   if(revision===0){const cached=await readHomeDetail<Roof[]>('roof-v1:'+addressId);if(cached&&active){setRoofs(cached);return;}}
   const g=await homeInsight<HomeGeometry>('geometry',{id:addressId},revision>0),main=g.buildings.filter(b=>b.main);
   const measured=new Map(main.map(b=>{const model=getHouseLidarModel(g,b);return [b.id,model&&model.fitRmse<=.3?triangleRoofEstimate(model.roof):null] as const;}));
   const heights=main.some(b=>!measured.get(b.id))?await homeInsight<HomeHeights>('height',{id:addressId},revision>0).catch(()=>null):null;
   const result=main.map(b=>({id:b.id,material:b.roofMaterial?.label??'Ikke oplyst',estimate:measured.get(b.id)??(heights?estimateRasterRoof(g,b,heights):null)}));
   if(active){setRoofs(result);if(result.length&&result.every(r=>r.estimate))void saveHomeDetail('roof-v1:'+addressId,result);}
  })().catch(e=>{if(active)setError(e instanceof Error?e.message:'Tagoplysninger kunne ikke hentes.');}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};
 },[addressId,revision]);
 const area=(roof:Roof)=>roof.estimate?`ca. ${Math.round(roof.estimate.area/5)*5} m²`:'–';
 const slope=(roof:Roof)=>roof.estimate?.slopeDegrees==null?'–':roof.estimate.slopeDegrees<5?'Fladt':`ca. ${Math.round(roof.estimate.slopeDegrees/5)*5}°`;
 return <PageCard testID="house-roof" icon="home" title="Taget">
  {loading?<LoadingState label="Henter tagoplysninger" rows={2}/>:null}
  {!loading&&!error&&!roofs.length?<Text style={p.secondary}>Vi kunne ikke finde et sikkert match til boligens tag.</Text>:null}
  {roofs.map((roof,i)=><View key={roof.id} style={s.roof}>{roofs.length>1?<Text style={s.building}>Bygning {i+1}</Text>:null}
   <View style={s.tiles}>{[[area(roof),'Areal'],[slope(roof),'Hældning']].map(([value,label])=><View key={label} style={s.tile}><Text style={s.value}>{value}</Text><Text style={s.label}>{label}</Text></View>)}</View>
   <View style={s.row}><Text style={s.rowLabel}>Materiale</Text><Text style={s.rowValue}>{roof.material}</Text></View>
  </View>)}
  {!loading&&roofs.some(r=>!r.estimate)?<Text style={p.secondary}>En streg betyder, at vi ikke kan beregne det sikkert endnu.</Text>:null}
  {error?<Text accessibilityRole="alert" style={p.secondary}>{error}</Text>:null}
  {!loading&&(error||!roofs.length)?<Pressable accessibilityRole="button" onPress={()=>setRevision(v=>v+1)} style={p.link}><Text style={p.linkText}>Prøv igen</Text></Pressable>:null}
 </PageCard>;
}
const s=StyleSheet.create({roof:{gap:8},building:{fontFamily:'Nunito_700Bold',fontSize:15,color:colors.ink},tiles:{flexDirection:'row',gap:8},tile:{flex:1,minWidth:0,backgroundColor:colors.paper,borderRadius:18,padding:14,gap:2},value:{fontFamily:'Nunito_700Bold',fontSize:24,lineHeight:30,color:colors.ink,fontVariant:['tabular-nums']},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16,minHeight:44,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.line},rowLabel:{fontFamily:'Nunito_600SemiBold',fontSize:15,color:colors.muted},rowValue:{fontFamily:'Nunito_700Bold',fontSize:15,color:colors.ink,flexShrink:1,textAlign:'right'},label:{fontFamily:'Nunito_600SemiBold',fontSize:13,lineHeight:18,color:colors.muted}});
