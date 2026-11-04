import {PublisherInformation} from './PublisherInformation';
import {DailyUsageNotificationSetting} from './DailyUsageNotificationSetting';
import {AccountPrivacyControls} from './AccountPrivacyControls';
import {AppText as Text} from './AppText';
import {SettingSwitch} from './SettingSwitch';
import {HapticPressable as Pressable} from './HapticPressable';
import { AppIcon } from './AppIcon';
import { StatusBar } from 'expo-status-bar';
import { ReactNode, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AddressSuggestion } from '../addresses';
import { useHouseholdSession } from '../hooks/useHouseholdSession';
import { useRememberedScroll } from '../hooks/useRememberedScroll';
import type { GridSupplier } from '../prices';
import { colors } from '../styles/theme';
import type { LowPriceAlertStatus } from '../hooks/useLowPriceAlert';
import type { HighPriceAlertStatus } from '../hooks/useHighPriceAlert';
import type { ConsumptionBudgetAlertStatus } from '../hooks/useConsumptionBudgetAlert';
import type { ChargingWindowAlertStatus } from '../hooks/useChargingWindowAlert';
import type { ConsumptionBudgetUnit } from '../services/low-price-alert';
import { BottomSheet, PrimaryButton, Segmented, SettingsGroup, SettingsRow, kit } from './SettingsKit';
import { AddressSheet } from './AddressSheet';
import { WasteReminderSheet, wasteReminderLabel } from './WasteReminderCard';

type Props = {
  openBudgetOnMount?: boolean;
  wasteReminder: ReturnType<typeof import('../hooks/useWasteReminder').useWasteReminder>;
  profileName: string;
  setProfileName: (value: string) => void;
  profileEmail: string;
  profileSaved: boolean;
  profileSaving: boolean;
  profileError: string;
  saveProfile: () => Promise<void> | void;
  address: string;
  setAddress: (value: string) => void;
  addressSelected: boolean;
  addressSuggestions: AddressSuggestion[];
  chooseAddress: (suggestion: AddressSuggestion) => Promise<void> | void;
  addressLookupLoading: boolean;
  addressError: string;
  selectedSupplier: GridSupplier;
  lowPriceAlerts: boolean;
  setLowPriceAlerts: (enabled: boolean) => Promise<void> | void;
  lowPriceAlertStatus: LowPriceAlertStatus;
  lowPriceAlertThresholdOre: number;
  setLowPriceAlertThresholdOre: (value: number) => Promise<void> | void;
  highPriceAlerts: boolean;
  setHighPriceAlerts: (enabled: boolean) => Promise<void> | void;
  highPriceAlertStatus: HighPriceAlertStatus;
  highPriceAlertThresholdOre: number;
  setHighPriceAlertThresholdOre: (value: number) => Promise<void> | void;
  consumptionBudgetAlerts: boolean;
  setConsumptionBudgetAlerts: (enabled: boolean) => Promise<void> | void;
  consumptionBudgetAlertStatus: ConsumptionBudgetAlertStatus;
  consumptionBudgetUnit: ConsumptionBudgetUnit;
  consumptionBudgetLimit: number;
  setConsumptionBudget: (unit: ConsumptionBudgetUnit, limit: number) => Promise<void> | void;
  chargingWindowAlerts: boolean;
  setChargingWindowAlerts: (enabled: boolean) => Promise<void> | void;
  chargingWindowAlertStatus: ChargingWindowAlertStatus;
  chargingDurationHours: number;
  chargingReadyByHour: number;
  setChargingWindow: (durationHours: number, readyByHour: number) => Promise<void> | void;
  monthlyEnergySummaryAlerts: boolean;
  setMonthlyEnergySummaryAlerts: (enabled: boolean) => Promise<void> | void;
  monthlyEnergySummaryHour: number;
  setMonthlyEnergySummary: (enabled: boolean, hour: number) => Promise<void> | void;
  navigation: ReactNode;
};

type Alert = 'low' | 'high' | 'budget' | 'charging' | 'summary';
type Sheet = Alert | 'name' | 'address' | 'waste' | 'about' | null;
const kr = (ore: number) => (ore / 100).toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const hour = (value: number) => String(value).padStart(2, '0');
const number = (value: number) => value.toLocaleString('da-DK');
// A notification that can not be delivered says why, instead of its setting.
function problem(status: string) {
  if (status === 'error') return 'Tillad notifikationer i telefonens indstillinger';
  if (status === 'unsupported') return 'Virker kun i mobilappen';
  if (status === 'development-build-required') return 'Kræver en development build';
  return null;
}
function initials(name: string, email: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length) return (words[0]![0]! + (words.length > 1 ? words[words.length - 1]![0]! : '')).toUpperCase();
  return (email[0] ?? '?').toUpperCase();
}

export function ProfilePage(props: Props) {
  const auth = useHouseholdSession();
  const household = auth.households.find(item => item.id === auth.householdId);
  const scroll = useRememberedScroll('profile');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [toggling, setToggling] = useState<Alert | null>(null);
  const [savingAlert, setSavingAlert] = useState(false);
  const [originalName, setOriginalName] = useState('');
  const [budgetUnit, setBudgetUnit] = useState<ConsumptionBudgetUnit>('kwh');
  const [amount, setAmount] = useState('');
  const [readyBy, setReadyBy] = useState('');
  const [duration, setDuration] = useState('4');
  const [inputError, setInputError] = useState('');
  const firstName = props.profileName.trim().split(/\s+/)[0];
  const missingAddress = !props.address.trim();

  const openAlert = (type: Alert) => {
    setInputError('');
    if (type === 'budget') { setBudgetUnit(props.consumptionBudgetUnit); setAmount(String(props.consumptionBudgetLimit)); }
    else if (type === 'charging') { setDuration(String(props.chargingDurationHours)); setReadyBy(hour(props.chargingReadyByHour)); }
    else if (type === 'summary') setReadyBy(hour(props.monthlyEnergySummaryHour));
    else setAmount(kr(type === 'low' ? props.lowPriceAlertThresholdOre : props.highPriceAlertThresholdOre));
    setSheet(type);
  };
  useEffect(() => { if (props.openBudgetOnMount) openAlert('budget'); }, [props.openBudgetOnMount]);
  // The name sheet closes itself once the save is confirmed.
  useEffect(() => { if (sheet === 'name' && props.profileSaved) setSheet(null); }, [props.profileSaved, sheet]);

  const closeName = () => { if (!props.profileSaved) props.setProfileName(originalName); setSheet(null); };
  const toggle = async (type: Alert, enabled: boolean) => {
    setToggling(type);
    try {
      if (type === 'low') await props.setLowPriceAlerts(enabled);
      else if (type === 'high') await props.setHighPriceAlerts(enabled);
      else if (type === 'budget') await props.setConsumptionBudgetAlerts(enabled);
      else if (type === 'charging') await props.setChargingWindowAlerts(enabled);
      else await props.setMonthlyEnergySummaryAlerts(enabled);
    } finally { setToggling(null); }
  };
  const saveAlert = async () => {
    if (!sheet || sheet === 'name' || sheet === 'address' || sheet === 'waste' || sheet === 'about') return;
    const value = Number(amount.trim().replace(/\./g, '').replace(',', '.'));
    if (sheet === 'budget' && (!Number.isFinite(value) || value < 1 || value > 100000)) { setInputError(`Vælg en grænse mellem 1 og 100.000 ${budgetUnit === 'kwh' ? 'kWh' : 'kr'}.`); return; }
    if ((sheet === 'low' || sheet === 'high') && (!Number.isFinite(value) || value < 0.25 || value > 20)) { setInputError('Vælg en pris mellem 0,25 og 20,00 kr/kWh.'); return; }
    const ready = Number(readyBy.trim());
    if ((sheet === 'charging' || sheet === 'summary') && (!/^\d{1,2}$/.test(readyBy.trim()) || ready < 0 || ready > 23)) { setInputError('Vælg et klokkeslæt fra 00 til 23.'); return; }
    setSavingAlert(true);
    try {
      if (sheet === 'budget') await props.setConsumptionBudget(budgetUnit, Math.round(value));
      else if (sheet === 'low') await props.setLowPriceAlertThresholdOre(Math.round(value * 100));
      else if (sheet === 'high') await props.setHighPriceAlertThresholdOre(Math.round(value * 100));
      else if (sheet === 'charging') await props.setChargingWindow(Number(duration), ready);
      else await props.setMonthlyEnergySummary(props.monthlyEnergySummaryAlerts, ready);
      setSheet(null);
    } finally { setSavingAlert(false); }
  };

  const alertRow = (type: Alert, first: boolean, icon: Parameters<typeof SettingsRow>[0]['icon'], title: string, enabled: boolean, status: string, value: string, extra?: string | null) => {
    const issue = enabled ? problem(status) : null;
    return <SettingsRow key={type} first={first} icon={icon} title={title} note={issue ?? (enabled ? extra ?? value : 'Slået fra')} noteTone={issue ? 'error' : extra && enabled ? 'ink' : 'muted'}
      accessibilityLabel={`${title}. ${issue ?? (enabled ? value : 'Slået fra')}. Tryk for at ændre.`} onPress={() => openAlert(type)}
      right={<Pressable accessibilityRole="switch" accessibilityLabel={`${title} til eller fra`} accessibilityState={{ checked: enabled, disabled: toggling !== null }} disabled={toggling !== null} onPress={() => void toggle(type, !enabled)} style={s.switch}>
        <SettingSwitch checked={enabled} busy={toggling === type} />
      </Pressable>} />;
  };

  const alertTitle: Record<Alert, string> = { low: 'Billig strøm', high: 'Dyr strøm', budget: 'Forbrugsgrænse', charging: 'Opladning af elbil', summary: 'Månedsoverblik' };
  const alertIcon = { low: 'zap', high: 'trending-up', budget: 'bar-chart-2', charging: 'battery-charging', summary: 'calendar' } as const;
  const isAlert = sheet === 'low' || sheet === 'high' || sheet === 'budget' || sheet === 'charging' || sheet === 'summary';

  return <SafeAreaView style={s.page} edges={['top']}>
    <StatusBar style="dark" />
    <ScrollView ref={scroll.scrollRef} onLayout={scroll.onLayout} onContentSizeChange={scroll.onContentSizeChange} onScroll={scroll.onScroll}
      scrollEventThrottle={100} contentContainerStyle={s.scroll}>
      <View style={s.content}>
        <Text accessibilityRole="header" style={s.title}>Profil</Text>
        <View style={s.hello}>
          <View style={s.avatar}><Text style={s.avatarText}>{initials(props.profileName, props.profileEmail)}</Text></View>
          <View style={s.helloCopy}>
            <Text style={s.helloName} numberOfLines={1}>{firstName ? `Hej, ${firstName}` : 'Hej'}</Text>
            <Text style={s.helloMeta} numberOfLines={1}>{household?.name || 'Mit hjem'}</Text>
          </View>
        </View>
        {auth.authError ? <Text accessibilityRole="alert" style={[kit.error, s.topError]}>{auth.authError}</Text> : null}

        {missingAddress ? <Pressable accessibilityRole="button" onPress={() => setSheet('address')} style={s.nudge}>
          <View style={s.nudgeIcon}><AppIcon name="map-pin" size={20} color={colors.white} /></View>
          <View style={s.helloCopy}><Text style={s.nudgeTitle}>Tilføj din adresse</Text><Text style={s.nudgeText}>Så finder vi dit netselskab og hvornår skraldet bliver hentet.</Text></View>
          <AppIcon name="chevron-right" size={20} color={colors.primary} />
        </Pressable> : null}

        <SettingsGroup title="Dig">
          <SettingsRow first icon="user" title="Navn" note={props.profileName.trim() || 'Tilføj dit navn'} onPress={() => { setOriginalName(props.profileName); setSheet('name'); }} />
          <SettingsRow icon="mail" title="E-mail" note={props.profileEmail || 'Ingen e-mail'} />
        </SettingsGroup>

        <SettingsGroup title="Dit hjem">
          <SettingsRow first icon="map-pin" title="Adresse" note={props.address.trim() || 'Ikke valgt endnu'} noteTone={props.address.trim() ? 'muted' : 'error'} onPress={() => setSheet('address')} />
          <SettingsRow icon="zap" title="Netselskab" note={props.addressLookupLoading ? 'Finder dit netselskab…' : props.address.trim() ? props.selectedSupplier.name : 'Findes ud fra din adresse'} />
          {props.addressError ? <Text accessibilityRole="alert" style={[kit.error, s.groupError]}>{props.addressError}</Text> : null}
        </SettingsGroup>

        <SettingsGroup title="Påmindelser">
          <DailyUsageNotificationSetting />
          <SettingsRow icon="trash-2" title="Affald" note={wasteReminderLabel(props.wasteReminder.preference)} onPress={() => setSheet('waste')} />
          {alertRow('low', false, 'zap', 'Billig strøm', props.lowPriceAlerts, props.lowPriceAlertStatus, `Under ${kr(props.lowPriceAlertThresholdOre)} kr/kWh`)}
          {alertRow('high', false, 'trending-up', 'Dyr strøm', props.highPriceAlerts, props.highPriceAlertStatus, `Over ${kr(props.highPriceAlertThresholdOre)} kr/kWh`)}
          {alertRow('charging', false, 'battery-charging', 'Opladning af elbil', props.chargingWindowAlerts, props.chargingWindowAlertStatus, `${props.chargingDurationHours} timer, klar kl. ${hour(props.chargingReadyByHour)}`)}
          {alertRow('budget', false, 'bar-chart-2', 'Forbrugsgrænse', props.consumptionBudgetAlerts, props.consumptionBudgetAlertStatus, `${number(props.consumptionBudgetLimit)} ${props.consumptionBudgetUnit === 'kwh' ? 'kWh' : 'kr'} om måneden`,
            props.consumptionBudgetAlertStatus === 'near-limit' ? 'Du nærmer dig din grænse' : props.consumptionBudgetAlertStatus === 'sent' ? 'Du har fået besked denne måned' : null)}
          {alertRow('summary', false, 'calendar', 'Månedsoverblik', props.monthlyEnergySummaryAlerts, 'off', `Kl. ${hour(props.monthlyEnergySummaryHour)}, én gang om måneden`)}
        </SettingsGroup>

        <SettingsGroup title="Konto">
          <SettingsRow first icon="home" title="Om Huslyg" note="Udgiver, kontakt og licenser" onPress={() => setSheet('about')} />
          <AccountPrivacyControls />
          <SettingsRow icon="log-out" title={signingOut ? 'Logger ud…' : 'Log ud'} busy={signingOut}
            onPress={async () => { setSigningOut(true); try { await auth.signOut(); } finally { setSigningOut(false); } }} />
        </SettingsGroup>
      </View>
    </ScrollView>

    <BottomSheet visible={sheet === 'name'} icon="user" title="Dit navn" onClose={closeName}>
      <Text style={kit.hint}>Vi bruger dit fornavn, når vi siger hej.</Text>
      <View style={kit.inputBox}><TextInput autoFocus accessibilityLabel="Navn" autoComplete="name" textContentType="name" placeholder="Fornavn og efternavn" placeholderTextColor={colors.muted}
        value={props.profileName} onChangeText={props.setProfileName} returnKeyType="done" onSubmitEditing={() => void props.saveProfile()} style={kit.input} /></View>
      {props.profileError ? <Text accessibilityRole="alert" style={kit.error}>{props.profileError}</Text> : null}
      <PrimaryButton label="Gem navn" busy={props.profileSaving} disabled={!props.profileName.trim()} onPress={() => void props.saveProfile()} />
    </BottomSheet>

    <AddressSheet visible={sheet === 'address'} current={props.address} onChoose={props.chooseAddress} onClose={() => setSheet(null)} />
    <WasteReminderSheet reminder={props.wasteReminder} visible={sheet === 'waste'} onClose={() => setSheet(null)} />

    <BottomSheet visible={sheet === 'about'} icon="home" title="Om Huslyg" onClose={() => setSheet(null)}>
      <PublisherInformation embedded />
      <Text style={kit.hint}>Vil du have en fuld kopi af alt, vi har om dig, også din profil, så skriv til info@huslyg.dk.</Text>
    </BottomSheet>

    <BottomSheet visible={isAlert} icon={isAlert ? alertIcon[sheet] : 'bell'} title={isAlert ? alertTitle[sheet] : ''} onClose={() => setSheet(null)}>
      {sheet === 'low' || sheet === 'high' ? <View style={kit.field}>
        <Text style={kit.label}>{sheet === 'low' ? 'Giv besked, når prisen er under' : 'Giv besked, før prisen går over'}</Text>
        <View style={kit.inputBox}><TextInput accessibilityLabel="Pris i kroner per kilowatttime" value={amount} onChangeText={value => { setAmount(value); setInputError(''); }} keyboardType="decimal-pad" selectTextOnFocus style={[kit.input, kit.bigInput]} /><Text style={kit.inputUnit}>kr/kWh</Text></View>
        <Text style={kit.hint}>{sheet === 'low' ? 'Standard er 1,50 kr/kWh. Prisen er den du betaler, med net og afgifter.' : 'Standard er 2,50 kr/kWh. Prisen er den du betaler, med net og afgifter.'}</Text>
      </View> : null}

      {sheet === 'budget' ? <>
        <View style={kit.field}><Text style={kit.label}>Mål i</Text>
          <Segmented label="Mål i" value={budgetUnit} onChange={setBudgetUnit} options={[{ value: 'kwh', label: 'kWh' }, { value: 'dkk', label: 'Kroner' }]} /></View>
        <View style={kit.field}><Text style={kit.label}>Højst om måneden</Text>
          <View style={kit.inputBox}><TextInput accessibilityLabel="Månedlig grænse" value={amount} onChangeText={value => { setAmount(value); setInputError(''); }} keyboardType="number-pad" selectTextOnFocus style={[kit.input, kit.bigInput]} /><Text style={kit.inputUnit}>{budgetUnit === 'kwh' ? 'kWh' : 'kr'}</Text></View>
          <Text style={kit.hint}>{budgetUnit === 'kwh' ? 'Vi siger til, hvis måneden ser ud til at ende over grænsen.' : 'Kroner er et skøn ud fra de aktuelle elpriser.'}</Text></View>
      </> : null}

      {sheet === 'charging' ? <>
        <View style={kit.field}><Text style={kit.label}>Hvor mange timer skal bilen lade?</Text>
          <Segmented label="Timer" value={duration} onChange={setDuration} options={['1', '2', '3', '4', '5', '6'].map(value => ({ value, label: value }))} /></View>
        <View style={kit.field}><Text style={kit.label}>Bilen skal være klar kl.</Text>
          <View style={kit.inputBox}><TextInput accessibilityLabel="Bilen skal være klar klokken" value={readyBy} onChangeText={value => { setReadyBy(value); setInputError(''); }} keyboardType="number-pad" maxLength={2} selectTextOnFocus style={[kit.input, kit.bigInput]} /><Text style={kit.inputUnit}>:00</Text></View>
          <Text style={kit.hint}>Vi finder de billigste timer i træk før det tidspunkt. Bilen behøver ikke være forbundet til appen.</Text></View>
      </> : null}

      {sheet === 'summary' ? <View style={kit.field}><Text style={kit.label}>Send overblikket kl.</Text>
        <View style={kit.inputBox}><TextInput accessibilityLabel="Klokkeslæt for månedsoverblik" value={readyBy} onChangeText={value => { setReadyBy(value); setInputError(''); }} keyboardType="number-pad" maxLength={2} selectTextOnFocus style={[kit.input, kit.bigInput]} /><Text style={kit.inputUnit}>:00</Text></View>
        <Text style={kit.hint}>Bemærk: overblikket bliver ikke sendt endnu. Det kommer i en senere version.</Text></View> : null}

      {inputError ? <Text accessibilityRole="alert" style={kit.error}>{inputError}</Text> : null}
      <PrimaryButton label="Gem" busy={savingAlert} onPress={() => void saveAlert()} />
    </BottomSheet>
    {props.navigation}
  </SafeAreaView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 16 },
  title: { fontFamily: 'Nunito_600SemiBold', fontSize: 30, lineHeight: 38, color: colors.ink },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12, marginBottom: 24 },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: 'Nunito_700Bold', fontSize: 20, color: colors.primary },
  helloCopy: { flex: 1, minWidth: 0 },
  helloName: { fontFamily: 'Nunito_700Bold', fontSize: 22, lineHeight: 28, color: colors.ink },
  helloMeta: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 20, color: colors.muted },
  topError: { marginBottom: 16 },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.primarySoft, borderRadius: 24, padding: 16, marginBottom: 20 },
  nudgeIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  nudgeTitle: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink },
  nudgeText: { fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 19, color: colors.ink },
  groupError: { paddingHorizontal: 16, paddingBottom: 14 },
  switch: { minHeight: 48, justifyContent: 'center', paddingLeft: 4 },
});
