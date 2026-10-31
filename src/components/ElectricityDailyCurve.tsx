import {AppText as Text} from './AppText';
import {AnimatedMetric} from './Motion';
import {useMemo,useState} from 'react';
import {StyleSheet,View} from 'react-native';
import type {PatternBucket} from '../services/electricity-patterns.mjs';
import {colors} from '../styles/theme';
import {InteractiveEnergyChart} from './InteractiveEnergyChart';
const hour=(n:number)=>String(n%24).padStart(2,'0');
// The busiest three hours in a row; null when every window is equal, so there is no peak to show.
export function busiestWindow(hours:PatternBucket[]){
 const windows=Array.from({length:22},(_,start)=>{const rows=hours.slice(start,start+3);return {start,total:rows.length===3&&rows.every(h=>h.averageKwh!==null)?rows.reduce((n,h)=>n+h.averageKwh!,0):null};}).filter(w=>w.total!==null);
 const sorted=[...windows].sort((a,b)=>b.total!-a.total!);
 const best=sorted[0],ties=best?sorted.filter(w=>Math.abs(w.total!-best.total!)<1e-9).length:0;
 return best&&best.total!>0&&ties<windows.length?{start:best.start,end:best.start+3,ties}:null;
}
export function ElectricityDailyCurve({hours,onScrubChange}:{hours:PatternBucket[];onScrubChange?:(active:boolean)=>void}){
 const [chosen,setChosen]=useState<number|null>(null);
 const {highlight,peak,chartPoints}=useMemo(()=>{
 const highlight=busiestWindow(hours)??undefined;
 const peak=[...hours].sort((a,b)=>(b.averageKwh??-1)-(a.averageKwh??-1))[0];
 const chartPoints=hours.map(h=>({label:hour(h.index),value:h.averageKwh}));
 return {highlight,peak,chartPoints};
 },[hours]);
 const index=chosen??peak?.index??0,row=hours[index];
 return <View style={s.container}>
  <View style={s.readout}><Text style={s.label}>Kl. {hour(index)}–{hour(index+1)}</Text><AnimatedMetric fast style={s.value} value={row?.averageKwh==null?'Ingen data':`${row.averageKwh.toLocaleString('da-DK',{maximumFractionDigits:2})} kWh`}/></View>
  <InteractiveEnergyChart points={chartPoints} selected={index} onSelect={setChosen} kind="line" highlight={highlight} onScrubChange={onScrubChange}/>
  <Text style={s.note}>Gennemsnit pr. time{highlight?'. Det stiplede felt er dine travleste tre timer':''}.</Text>
 </View>;
}
const s=StyleSheet.create({container:{gap:8,paddingTop:12,marginTop:2,borderTopWidth:StyleSheet.hairlineWidth,borderTopColor:colors.line},readout:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:10},label:{fontFamily:'Nunito_600SemiBold',fontSize:14,color:colors.muted},value:{fontFamily:'Nunito_700Bold',fontSize:20,color:colors.ink,fontVariant:['tabular-nums']},note:{fontFamily:'Nunito_600SemiBold',fontSize:14,lineHeight:20,color:colors.muted}});
