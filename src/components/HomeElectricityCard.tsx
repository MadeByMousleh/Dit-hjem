import {AppText as Text} from './AppText';
import {PageCard,pageCardStyles as p} from './PageCard';
import {LoadingState} from './LoadingState';
import {ActivityIndicator,StyleSheet,View} from 'react-native';
import {AppIcon} from './AppIcon';
import {useElectricityPatterns} from '../hooks/useElectricityPatterns';
import {colors} from '../styles/theme';
export function HomeElectricityCard({supplierName,supplierSource,now=Date.now()}:{supplierName?:string;supplierSource?:string;now?:number}){
 const {result,loading,error}=useElectricityPatterns(now);
 const baseline=result?.baseline,hasBaseline=baseline&&baseline.status!=='insufficient_data'&&baseline.watts!==null;
 const annual=result?.annual;
 const kwh=annual?.completeDays?annual.kwh.toLocaleString('da-DK',{maximumFractionDigits:0}):null;
 const base=hasBaseline?baseline.kwhPerDay!.toLocaleString('da-DK',{maximumFractionDigits:1}):null;
 return <PageCard testID="house-electricity" icon="zap" title="El i huset">
  {loading&&!result?<LoadingState label="Henter boligens eloplysninger" rows={2}/>:<>
   <View style={s.tiles}>
    <View style={s.tile}><Text style={s.value}>{kwh?<>{kwh}<Text style={s.unit}>{' '}kWh</Text></>:'–'}</Text><Text style={s.label}>{annual?.completeDays?`Brugt i ${annual.year} indtil nu`:'Afventer målinger'}</Text></View>
    <View style={s.tile}><Text style={s.value}>{base?<>{base}<Text style={s.unit}>{' '}kWh</Text></>:'–'}</Text><Text style={s.label}>{base?(baseline!.status==='preliminary'?'Grundforbrug pr. døgn, foreløbigt':'Grundforbrug pr. døgn'):'Grundforbrug afventer målinger'}</Text></View>
   </View>
   {base?<Text style={p.secondary}>Grundforbruget er det huset bruger, når ingen gør noget: køleskab, router og standby.</Text>:null}
   <View style={s.row}><Text style={s.rowLabel}>Netselskab</Text><Text style={s.rowValue}>{supplierName||'Ikke fundet'}</Text></View>
   <Text style={s.note}>{supplierSource??'Tjek netselskabet på din elregning.'}</Text>
  </>}
  {result?.loadFailed||error?<Text style={s.note}>Noget historik kunne ikke hentes. Vi viser kun de målinger, vi kan læse.</Text>:null}
 </PageCard>;
}
const s=StyleSheet.create({tiles:{flexDirection:'row',gap:10},tile:{flex:1,minWidth:0,backgroundColor:colors.paper,borderRadius:18,padding:14,gap:2},value:{fontFamily:'Nunito_700Bold',fontSize:24,lineHeight:30,color:colors.ink,fontVariant:['tabular-nums']},unit:{fontFamily:'Nunito_600SemiBold',fontSize:14,color:colors.muted},label:{fontFamily:'Nunito_600SemiBold',fontSize:13,lineHeight:18,color:colors.muted},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:16,minHeight:44,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.line},rowLabel:{fontFamily:'Nunito_600SemiBold',fontSize:15,color:colors.muted},rowValue:{fontFamily:'Nunito_700Bold',fontSize:15,color:colors.ink,flexShrink:1,textAlign:'right'},note:{fontFamily:'Nunito_500Medium',fontSize:13,lineHeight:18,color:colors.muted}});
