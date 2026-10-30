import {useState} from 'react';
import {ActivityIndicator,StyleSheet} from 'react-native';
import {AppText as Text} from './AppText';
import {HapticPressable as Pressable} from './HapticPressable';
import {SettingsDropdown} from './SettingsDropdown';
import {AppIcon} from './AppIcon';
import {PageCard,pageCardStyles as p} from './PageCard';
import {BottomSheet,kit} from './SettingsKit';
import {colors} from '../styles/theme';
import {reminderText} from '../utils/wasteAdvice';
import type {useWasteReminder} from '../hooks/useWasteReminder';

type Reminder=ReturnType<typeof useWasteReminder>;
const options=[{value:'off',label:'Ingen påmindelse'},{value:'days:1',label:'Dagen før kl. 07'},{value:'days:2',label:'2 dage før kl. 07'},{value:'hours:1',label:'Kl. 06 samme dag'},{value:'hours:3',label:'Kl. 04 samme dag'}];
const valueOf=(preference:Reminder['preference'])=>preference.enabled?`${preference.unit}:${preference.amount}`:'off';
export const wasteReminderLabel=(preference:Reminder['preference'])=>options.find(option=>option.value===valueOf(preference))?.label??reminderText(preference);

export function WasteReminderSheet({reminder,visible,onClose}:{reminder:Reminder;visible:boolean;onClose:()=>void}){
 const [busy,setBusy]=useState(false);
 const {preference,ready,status}=reminder;
 async function change(value:string){setBusy(true);try{const [unit,amount]=value.split(':');await reminder.update({enabled:value!=='off',amount:Number(amount)||1,unit:unit==='hours'?'hours':'days'});}finally{setBusy(false);}}
 return <BottomSheet visible={visible} icon="bell" title="Påmindelse om affald" onClose={onClose}>
  <SettingsDropdown label="Giv mig besked" value={valueOf(preference)} valueLabel={wasteReminderLabel(preference)} disabled={!ready||busy} options={options} onChange={v=>void change(v)}/>
  <Text style={kit.hint}>Kommunen oplyser ikke hvornår på dagen skraldebilen kommer, så vi regner fra kl. 07.</Text>
  {busy?<ActivityIndicator color={colors.primary}/>:null}{status?<Text accessibilityLiveRegion="polite" style={kit.hint}>{status}</Text>:null}
 </BottomSheet>;
}

export function WasteReminderCard({reminder}:{reminder:Reminder}){
 const [open,setOpen]=useState(false);
 const label=wasteReminderLabel(reminder.preference);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel={`Påmindelse: ${label}. Tryk for at ændre.`} onPress={()=>setOpen(true)}>
   <PageCard testID="waste-reminder" icon="bell" title="Påmindelse" right={<AppIcon name="chevron-right" size={20} color={colors.muted}/>}>
    <Text style={s.value}>{label}</Text>
    <Text style={p.secondary}>{reminder.preference.enabled?'Vi giver dig besked på telefonen før hver tømning.':'Få besked på telefonen, så du ikke glemmer spanden.'}</Text>
   </PageCard>
  </Pressable>
  <WasteReminderSheet reminder={reminder} visible={open} onClose={()=>setOpen(false)}/>
 </>;
}

const s=StyleSheet.create({
 value:{fontFamily:'Nunito_700Bold',fontSize:22,lineHeight:28,color:colors.ink},
});
