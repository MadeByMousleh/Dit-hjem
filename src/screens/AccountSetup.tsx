import {AppText as Text} from '../components/AppText';
import {AppModal as Modal} from '../components/AppModal';
import {HapticPressable as Pressable} from '../components/HapticPressable';
import {StatusBar} from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Easing, Image, Keyboard, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppIcon, type AppIconName } from '../components/AppIcon';
import { ExistingAuthorizationHelp } from '../components/EncryptedEnergyControls';
import { useEnergyVault } from '../components/EnergyVaultGate';
import { useHouseholdSession } from '../hooks/useHouseholdSession';
import { usePowerSetup } from '../hooks/usePowerSetup';
import { useElectricityWidgets } from '../hooks/useElectricityWidgets';
import { saveWastePreference } from '../hooks/useWasteReminder';
import {EloverblikDataInformation} from '../components/EloverblikDataInformation';
import {ElectricityImportProgress} from '../components/ElectricityImportProgress';
import { SettingSwitch } from '../components/SettingSwitch';
import { Segmented } from '../components/SettingsKit';
import { hasPrivateHeatingConnection, syncHeating } from '../services/private-heating';
import { API_URL, getSupabase } from '../services/supabase';
import { loadProfile, saveProfile as saveStoredProfile } from '../services/storage';
import { findAddressGrid, isPreciseAddress, saveSetupProfile } from '../services/onboarding-profile';
import { resolveAddress, searchAddresses, type AddressSuggestion } from '../addresses';
import { fetchPrices, GRID_SUPPLIERS } from '../prices';
import { colors } from '../styles/theme';
import { chartPalette } from '../styles/chartPalette';
import { isEloverblikReturnUrl } from '../services/eloverblik-return';
import { summaryFromBbr } from '../utils/houseSummary';
import { countHours, hoursText, suggestLimits, todayHourly } from '../utils/onboardingPrices';
import { defaultPriceLimits, priceLevel, validPriceLimits, type PriceLimits } from '../utils/priceLimits';
import { defaultWidgetAppearance } from '../utils/widgetAppearance';
import { IntroArt } from '../components/IntroArt';
import { introHaptic } from '../utils/introHaptics';

// The intro: a short welcome, then the few questions Huslyg needs to work well from the first minute.
// Questions can not be skipped; the two provider logins can, because they need MitID or a heating bill.
type Step = 'welcome' | 'name' | 'address' | 'price' | 'car' | 'alerts' | 'power' | 'heat' | 'done';
const POWER_STEP = 6;
const hourText = (hour: number) => String(hour).padStart(2, '0');
const kr = (value: number) => value.toLocaleString('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const zone = 'Europe/Copenhagen';
const hourNow = () => Number(new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' }).format(Date.now()));
const greeting = () => { const h = hourNow(); return h < 5 ? 'God nat' : h < 10 ? 'God morgen' : h < 12 ? 'God formiddag' : h < 18 ? 'God eftermiddag' : 'God aften'; };
const level = { low: chartPalette.cheap, medium: chartPalette.normal, high: chartPalette.expensive } as const;
const levelInk = { low: '#1F6B45', medium: '#7A5300', high: '#A1201A' } as const;

type House = { summary?: string; heating?: string; photo?: string; marker?: { x: number; y: number } };
type Alerts = { low: boolean; high: boolean; waste: boolean; charging: boolean };

export function AccountSetup({ onFinish, previewMode = false }: { onFinish: () => void; previewMode?: boolean }) {
  const vault = useEnergyVault(), auth = useHouseholdSession();
  const userId = auth.session!.user.id, householdId = auth.householdId ?? '';
  const widgets = useElectricityWidgets(userId, householdId);
  const { width, height } = useWindowDimensions();
  const [viewport, setViewport] = useState({ width, height, top: 0 });
  const [index, setIndex] = useState(0);
  const power = usePowerSetup(vault, index >= POWER_STEP);
  const [first, setFirst] = useState(''), [last, setLast] = useState('');
  const [query, setQuery] = useState(''), [address, setAddress] = useState<AddressSuggestion | null>(null);
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [grid, setGrid] = useState<{ id?: string; name: string }>();
  const [addressBusy, setAddressBusy] = useState(false), [addressError, setAddressError] = useState(''), [gridWarning, setGridWarning] = useState('');
  const [house, setHouse] = useState<House>({}), [houseLoading, setHouseLoading] = useState(false), [photoReady, setPhotoReady] = useState(false);
  const [hours, setHours] = useState<{ hour: number; price: number }[]>([]), [pricesLoading, setPricesLoading] = useState(false), [pricesFailed, setPricesFailed] = useState(false);
  const [limits, setLimits] = useState<PriceLimits>(defaultPriceLimits), [limitsChosen, setLimitsChosen] = useState(false);
  const [ev, setEv] = useState<boolean | null>(null), [chargeHours, setChargeHours] = useState('4'), [readyBy, setReadyBy] = useState(7);
  const [alerts, setAlerts] = useState<Alerts>({ low: true, high: false, waste: true, charging: true });
  const [notificationNote, setNotificationNote] = useState('');
  const [profileLoading, setProfileLoading] = useState(true), [profileError, setProfileError] = useState(''), [profileRetry, setProfileRetry] = useState(0);
  const [heat, setHeat] = useState<'loading' | 'ready' | 'done'>('loading'), [heatStatusError, setHeatStatusError] = useState(''), [heatRetry, setHeatRetry] = useState(0), [heatWarning, setHeatWarning] = useState('');
  const [username, setUsername] = useState(''), [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [help, setHelp] = useState(false), [dontShow, setDontShow] = useState(!previewMode);
  const [reduceMotion, setReduceMotion] = useState(true);
  const entry = useRef(new Animated.Value(1)).current, float = useRef(new Animated.Value(0)).current, progress = useRef(new Animated.Value(0)).current;
  const reveal = useRef(new Animated.Value(0)).current, done = useRef(new Animated.Value(0)).current;
  const addressSequence = useRef(0), actionLock = useRef(false), mounted = useRef(true);
  const scroll = useRef<ScrollView>(null);
  const direction = useRef(1);

  const heatOffered = address?.municipalityCode === '0540' && (!house.heating || house.heating === 'Fjernvarme');
  const steps: Step[] = useMemo(() => ['welcome', 'name', 'address', 'price', 'car', 'alerts', 'power', ...(heatOffered ? ['heat' as const] : []), 'done'], [heatOffered]);
  const step = steps[Math.min(index, steps.length - 1)]!;
  const questions = steps.length - 2, questionNumber = Math.min(Math.max(index, 1), questions);
  const locked = busy || (step === 'power' && power.busy);

  // Android can recreate the app while MitID is open. Resume at the electricity step once the saved profile is back.
  useEffect(() => {
    if (profileLoading || profileError || !first.trim() || !last.trim() || !isPreciseAddress(address)) return;
    let active = true;
    const resume = (url: string) => { if (active && isEloverblikReturnUrl(url)) setIndex(POWER_STEP); };
    const subscription = Linking.addEventListener('url', event => resume(event.url));
    if (Platform.OS !== 'web') void Linking.getInitialURL().then(url => { if (url) resume(url); }).catch(() => {});
    return () => { active = false; subscription.remove(); };
  }, [profileLoading, profileError, first, last, address]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; addressSequence.current++; }; }, []);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => { if (active) setReduceMotion(value); });
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => { active = false; listener.remove(); };
  }, []);
  // The welcome house floats gently; nothing else loops.
  useEffect(() => {
    if (reduceMotion || (step !== 'welcome' && step !== 'done')) { float.setValue(0); return; }
    const animation = Animated.loop(Animated.sequence([
      Animated.timing(float, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
      Animated.timing(float, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true, isInteraction: false }),
    ]));
    animation.start(); return () => animation.stop();
  }, [float, reduceMotion, step]);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
    setError('');
    Animated.timing(progress, { toValue: questionNumber / questions, duration: reduceMotion ? 0 : 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    entry.setValue(reduceMotion ? 1 : 0);
    if (step === 'done') { done.setValue(reduceMotion ? 1 : 0); introHaptic('success'); }
    if (reduceMotion) return;
    const animations = [Animated.timing(entry, { toValue: 1, duration: 520, easing: Easing.out(Easing.exp), useNativeDriver: true, isInteraction: false })];
    if (step === 'done') animations.push(Animated.spring(done, { toValue: 1, damping: 11, stiffness: 140, mass: 0.9, useNativeDriver: true, isInteraction: false }));
    const animation = Animated.parallel(animations); animation.start(); return () => animation.stop();
  }, [step, reduceMotion]);
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const update = () => setViewport({ width: window.visualViewport?.width ?? window.innerWidth, height: window.visualViewport?.height ?? window.innerHeight, top: window.visualViewport?.offsetTop ?? 0 });
    const visual = window.visualViewport;
    update(); window.addEventListener('resize', update); visual?.addEventListener('resize', update); visual?.addEventListener('scroll', update);
    return () => { window.removeEventListener('resize', update); visual?.removeEventListener('resize', update); visual?.removeEventListener('scroll', update); };
  }, []);
  // Everything we already know is filled in, so a returning user only confirms.
  useEffect(() => {
    let active = true;
    setProfileLoading(true); setProfileError('');
    loadProfile(userId, auth.session!.user.email).then(profile => {
      if (!active) return;
      const metadata = auth.session!.user.user_metadata;
      setFirst(profile?.firstName ?? metadata.given_name ?? profile?.name?.split(' ')[0] ?? '');
      setLast(profile?.lastName ?? metadata.family_name ?? profile?.name?.split(' ').slice(1).join(' ') ?? '');
      setQuery(profile?.address ?? '');
      const saved: AddressSuggestion | null = profile?.addressId ? { kind: 'address', id: profile.addressId, text: profile.address ?? '', x: profile.addressX, y: profile.addressY, municipalityCode: profile.municipalityCode, postcode: profile.postcode } : null;
      if (isPreciseAddress(saved)) { setAddress(saved); if (profile?.gridSupplierName) setGrid({ id: profile.gridSupplierId, name: profile.gridSupplierName }); void loadHouse(saved); }
      if (profile?.chargingWindowAlerts) { setEv(true); setChargeHours(String(profile.chargingDurationHours ?? 4)); setReadyBy(profile.chargingReadyByHour ?? 7); }
      if (profile?.lowPriceAlerts !== undefined || profile?.highPriceAlerts !== undefined) setAlerts(current => ({ ...current, low: !!profile?.lowPriceAlerts, high: !!profile?.highPriceAlerts }));
    }).catch(() => { if (active) setProfileError('Din profil kunne ikke hentes. Prøv igen.'); })
      .finally(() => { if (active) setProfileLoading(false); });
    return () => { active = false; };
  }, [userId, profileRetry]);
  // Limits the user already chose on the dashboard win over a fresh suggestion.
  useEffect(() => {
    const stored = widgets.appearances?.priceChart?.priceLimits;
    if (widgets.ready && validPriceLimits(stored) && !limitsChosen) { setLimits(stored); setLimitsChosen(true); }
  }, [widgets.ready]);
  useEffect(() => {
    if (step !== 'heat') return;
    let active = true;
    setHeat('loading'); setHeatStatusError('');
    hasPrivateHeatingConnection(vault).then(connected => { if (active) setHeat(connected ? 'done' : 'ready'); })
      .catch(() => { if (active) { setHeat('ready'); setHeatStatusError('Varmeforbindelsen kunne ikke kontrolleres. Prøv igen.'); } });
    return () => { active = false; };
  }, [vault, step, heatRetry]);
  useEffect(() => {
    if (step !== 'address' || address || query.trim().length < 3) { if (!query.trim()) setSuggestions([]); return; }
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setAddressBusy(true);
      searchAddresses(query, controller.signal).then(items => {
        if (active) { setSuggestions(items); setAddressError(items.length ? '' : 'Ingen adresser fundet. Prøv med vejnavn, husnummer og postnummer.'); }
      }).catch(() => { if (active) setAddressError('Adresserne kunne ikke hentes. Tjek forbindelsen og prøv igen.'); })
        .finally(() => { if (active) setAddressBusy(false); });
    }, 220);
    return () => { active = false; controller.abort(); clearTimeout(timer); };
  }, [query, address, step]);
  // Today's real prices for the price question, for the grid company at the chosen address.
  useEffect(() => {
    if (step !== 'price' || hours.length || pricesLoading) return;
    const supplier = grid?.id ? GRID_SUPPLIERS.find(item => item.id === grid.id) : undefined;
    const area = supplier?.area ?? (Number(address?.postcode ?? 0) < 5000 ? 'DK2' : 'DK1');
    let active = true;
    setPricesLoading(true); setPricesFailed(false);
    fetchPrices(area, supplier?.id ?? (area === 'DK2' ? 'radius_c' : 'n1_c')).then(points => {
      if (!active) return;
      const today = todayHourly(points);
      setHours(today);
      if (!limitsChosen) setLimits(suggestLimits(today));
      if (today.length < 12) setPricesFailed(true);
    }).catch(() => { if (active) setPricesFailed(true); }).finally(() => { if (active) setPricesLoading(false); });
    return () => { active = false; };
  }, [step]);

  async function loadHouse(chosen: AddressSuggestion) {
    if (!isPreciseAddress(chosen)) return;
    setHouseLoading(true); setPhotoReady(false); setHouse({}); reveal.setValue(0);
    const bbr = fetch(`${API_URL}/api/address/search?${new URLSearchParams({ mode: 'bbr', q: chosen.text, id: chosen.id })}`, { headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : null).then(result => summaryFromBbr(result)).catch(() => null);
    const photoParams = new URLSearchParams({ mode: 'photos', x: String(chosen.x), y: String(chosen.y), v: '2' });
    const photo = fetch(`${API_URL}/api/address/search?${photoParams}`, { headers: { Accept: 'application/json' } })
      .then(response => response.ok ? response.json() : null)
      .then(result => { const list: { direction: string; marker?: { x: number; y: number } }[] = Array.isArray(result?.photos) ? result.photos : []; const pick = list.find(item => item.direction === 'south') ?? list[0];
        // Only a marker the server placed for this photo; never a guessed centre.
        const marker = result?.renderVersion === 2 && pick?.marker && pick.marker.x >= 0 && pick.marker.x <= 1 && pick.marker.y >= 0 && pick.marker.y <= 1 ? pick.marker : undefined;
        return pick ? { uri: `${API_URL}/api/address/search?${photoParams}&direction=${encodeURIComponent(pick.direction)}`, marker } : undefined; })
      .catch(() => undefined);
    const [facts, photoUri] = await Promise.all([bbr, photo]);
    if (!mounted.current) return;
    setHouse({ summary: facts?.summary, heating: facts?.heating, photo: photoUri?.uri, marker: photoUri?.marker });
    setHouseLoading(false);
    introHaptic('success');
    if (reduceMotion) reveal.setValue(1); else Animated.spring(reveal, { toValue: 1, damping: 16, stiffness: 120, useNativeDriver: true }).start();
  }
  function editAddress(value: string) { addressSequence.current++; setQuery(value); setAddress(null); setGrid(undefined); setSuggestions([]); setAddressBusy(false); setAddressError(''); setGridWarning(''); setHouse({}); setHours([]); }
  async function chooseAddress(value: AddressSuggestion) {
    if (value.searchText) { editAddress(value.searchText); setAddressError(value.refinement === 'unit' ? 'Vælg etage og dør.' : 'Skriv husnummeret, og vælg så din adresse.'); return; }
    const id = ++addressSequence.current;
    setAddressBusy(true); setAddressError('');
    try {
      const selected = isPreciseAddress(value) ? value : await resolveAddress(value.id, value.text);
      if (!isPreciseAddress(selected)) throw new Error('Adressen mangler stadig nødvendige oplysninger.');
      if (id !== addressSequence.current) return;
      setAddress(selected); setQuery(selected.text); setSuggestions([]); setGridWarning(''); setGrid(undefined); setHours([]);
      void loadHouse(selected);
      try {
        const found = await findAddressGrid(selected);
        if (id === addressSequence.current) { setGrid(found); if (!found.id) setGridWarning('Netselskabet er fundet, men dets priser findes ikke i appen endnu.'); }
      } catch (cause) { if (id === addressSequence.current) setGridWarning(cause instanceof Error ? cause.message : 'Netselskabet kunne ikke findes.'); }
    } catch (cause) { if (id === addressSequence.current) setAddressError(cause instanceof Error ? cause.message : 'Adressen kunne ikke vælges. Prøv igen.'); }
    finally { if (id === addressSequence.current) setAddressBusy(false); }
  }
  async function run(action: () => Promise<void>) {
    if (actionLock.current) return;
    actionLock.current = true; setBusy(true); setError('');
    try { await action(); } catch (cause) { if (mounted.current) setError(cause instanceof Error ? cause.message : 'Noget gik galt. Prøv igen.'); }
    finally { actionLock.current = false; if (mounted.current) setBusy(false); }
  }
  const forward = () => { direction.current = 1; introHaptic('step'); setIndex(value => Math.min(value + 1, steps.length - 1)); };
  async function askNotifications() {
    if (Platform.OS === 'web') return true;
    const notifications = await import('expo-notifications');
    const current = await notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await notifications.requestPermissionsAsync()).granted;
  }
  async function next() {
    if (locked) return;
    if (step === 'name' && (!first.trim() || !last.trim())) { introHaptic('warning'); setError('Skriv både fornavn og efternavn.'); return; }
    if (step === 'address') {
      if (!isPreciseAddress(address)) { introHaptic('warning'); setError('Vælg din fulde adresse på listen.'); return; }
      await run(async () => { await saveSetupProfile(userId, first, last, address, grid); if (mounted.current) forward(); });
      return;
    }
    if (step === 'price' && !validPriceLimits(limits)) { introHaptic('warning'); setError('Dyr skal være højere end billig.'); return; }
    if (step === 'car' && ev === null) { introHaptic('warning'); setError('Vælg ja eller nej.'); return; }
    if (step === 'alerts') {
      const wanted = alerts.low || alerts.high || alerts.waste || (ev === true && alerts.charging);
      await run(async () => {
        const granted = wanted ? await askNotifications().catch(() => false) : true;
        if (mounted.current) { setNotificationNote(granted ? '' : 'Notifikationer er ikke tilladt endnu. Du kan slå dem til i telefonens indstillinger.'); forward(); }
      });
      return;
    }
    if (step === 'done') { await finish(); return; }
    forward();
  }
  async function finish() {
    await run(async () => {
      const client = await getSupabase();
      const existing = await loadProfile(userId, auth.session!.user.email);
      const profile = { ...existing, lowPriceAlerts: alerts.low, highPriceAlerts: alerts.high, lowPriceAlertThresholdOre: Math.round(limits.cheapBelow * 100), highPriceAlertThresholdOre: Math.round(limits.expensiveFrom * 100),
        chargingWindowAlerts: ev === true && alerts.charging, chargingDurationHours: Number(chargeHours), chargingReadyByHour: readyBy };
      await saveStoredProfile(profile, userId);
      if (householdId) await saveWastePreference(userId, householdId, { enabled: alerts.waste, amount: 1, unit: 'days' });
      // The price card on the dashboard uses the same limits as the alerts.
      await Promise.resolve(widgets.customize('priceChart', { ...(widgets.appearances?.priceChart ?? defaultWidgetAppearance), priceLimits: limits })).catch(() => undefined);
      const result = await client.auth.updateUser({ data: { onboarding_pending: false, onboarding_version: 3, onboarding_do_not_show_again: dontShow } });
      if (result.error) throw new Error('Opsætningen kunne ikke gemmes. Prøv igen.');
      introHaptic('success');
      onFinish();
    });
  }
  function back() { if (!locked && index > 0) { direction.current = -1; setIndex(index - 1); } }

  const browserStyle = Platform.OS === 'web' ? { position: 'absolute' as const, top: viewport.top, left: 0, width: viewport.width, height: viewport.height } : undefined;
  const provider = step === 'power' || step === 'heat';
  const providerDone = (step === 'power' && power.state === 'done') || (step === 'heat' && heat === 'done');
  const ready = step === 'name' ? !!first.trim() && !!last.trim() && !profileLoading : step === 'address' ? isPreciseAddress(address) && !addressBusy : step === 'price' ? validPriceLimits(limits) && !pricesLoading : step === 'car' ? ev !== null : true;
  const nextLabel = step === 'welcome' ? 'Kom i gang' : step === 'address' ? 'Det er mit hjem' : step === 'price' ? 'Det passer' : step === 'done' ? 'Åbn mit overblik' : provider && !providerDone ? 'Gør det senere' : 'Fortsæt';
  const counts = countHours(hours, limits);
  const nudge = (key: keyof PriceLimits, delta: number) => {
    setLimitsChosen(true); setError('');
    setLimits(current => {
      const value = Math.max(0, Math.round((current[key] + delta) * 10) / 10);
      const nextLimits = { ...current, [key]: value };
      if (key === 'cheapBelow' && nextLimits.expensiveFrom <= value) nextLimits.expensiveFrom = Math.round((value + 0.1) * 10) / 10;
      if (key === 'expensiveFrom' && nextLimits.cheapBelow >= value) nextLimits.cheapBelow = Math.max(0, Math.round((value - 0.1) * 10) / 10);
      return nextLimits;
    });
  };
  const maxPrice = Math.max(limits.expensiveFrom * 1.25, ...hours.map(item => item.price), 0.5);
  const floatY = float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] });
  // New pages slide in from the side you are going to; going back slides the other way.
  const entryStyle = { opacity: entry, transform: [{ translateX: entry.interpolate({ inputRange: [0, 1], outputRange: [36 * direction.current, 0] }) }] };
  const stagger = (order: number) => ({ opacity: entry.interpolate({ inputRange: [0, Math.min(0.9, 0.2 + order * 0.15), 1], outputRange: [0, 0, 1] }), transform: [{ translateX: entry.interpolate({ inputRange: [0, 1], outputRange: [(28 + order * 14) * direction.current, 0] }) }] });

  const Choice = ({ selected, icon, title, text, onPress }: { selected: boolean; icon: AppIconName; title: string; text: string; onPress: () => void }) =>
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={onPress} style={[s.choice, selected && s.choiceOn]}>
      <View style={[s.choiceIcon, selected && s.choiceIconOn]}><AppIcon name={icon} size={22} color={selected ? colors.white : colors.ink} /></View>
      <View style={s.flex}><Text style={s.choiceTitle}>{title}</Text><Text style={s.choiceText}>{text}</Text></View>
      <View style={[s.radio, selected && s.radioOn]}>{selected ? <View style={s.radioDot} /> : null}</View>
    </Pressable>;
  const Toggle = ({ on, icon, title, text, onChange, first: isFirst }: { on: boolean; icon: AppIconName; title: string; text: string; onChange: (value: boolean) => void; first?: boolean }) =>
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${text}`} onPress={() => onChange(!on)} style={[s.toggle, !isFirst && s.toggleLine]}>
      <View style={s.toggleIcon}><AppIcon name={icon} size={18} color={colors.ink} /></View>
      <View style={s.flex}><Text style={s.toggleTitle}>{title}</Text><Text style={s.choiceText}>{text}</Text></View>
      <SettingSwitch checked={on} />
    </Pressable>;

  const title: Record<Step, string> = {
    welcome: 'Velkommen\nhjem.', name: 'Hvad skal vi\nkalde dig?', address: 'Hvor bor du?', price: 'Hvornår er strøm\ndyr for dig?', car: 'Har du elbil?',
    alerts: 'Hvad vil du have\nbesked om?', power: 'Se dit eget\nelforbrug.', heat: 'Og din varme?', done: first ? `Dit hjem er klar,\n${first}.` : 'Dit hjem er klar.',
  };
  const lead: Record<Step, string> = {
    welcome: 'På to minutter gør vi Huslyg klar til netop dit hjem.',
    name: 'Så kan vi sige hej på en ordentlig måde.',
    address: 'Vi bruger den til dit netselskab, dine elpriser, affald og dit hus.',
    price: 'Vi farver priserne efter din smag og giver besked, når det passer dig.',
    car: 'Så finder vi de billigste timer at lade i.',
    alerts: 'Kun det du vælger. Du kan altid ændre det under Profil.',
    power: 'Forbind Eloverblik med MitID, så viser vi dit forbrug time for time.',
    heat: 'Har du fjernvarme fra Sønderborg Varme, kan vi også følge varmen.',
    done: 'Alt er sat op. Sådan ser det ud:',
  };

  return <Modal visible transparent animationType={reduceMotion ? 'none' : 'fade'} statusBarTranslucent onRequestClose={back}>
    <View style={[s.backdrop, browserStyle]}>
      <SafeAreaView style={s.safe}><StatusBar style="dark"/>
        <KeyboardAvoidingView style={s.page} behavior={Platform.select({ ios: 'padding', android: 'height' })}>
          <View style={s.top}>
            {index > 0 && step !== 'done' ? <Pressable accessibilityRole="button" accessibilityLabel="Tilbage" disabled={locked} onPress={back} style={s.back}><AppIcon name="arrow-left" size={22} color={colors.ink} /></Pressable> : <View style={s.back} />}
            {step !== 'welcome' && step !== 'done' ? <View accessible accessibilityLabel={`Spørgsmål ${questionNumber} af ${questions}`} style={s.track}><Animated.View style={[s.fill, { width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]} /></View> : <View style={s.flex} />}
            <Text style={s.count}>{step !== 'welcome' && step !== 'done' ? `${questionNumber}/${questions}` : ''}</Text>
          </View>

          <ScrollView ref={scroll} style={s.flex} contentContainerStyle={[s.scrollContent, (step === 'welcome' || step === 'done') && s.centered]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            <View style={s.body}>
              {step === 'welcome' ? <Animated.View style={[s.hero, { transform: [{ translateY: floatY }] }]}><IntroArt kind="welcome" reduced={reduceMotion} size={Math.min(width - 40, height < 720 ? 220 : 270)} /></Animated.View> : null}
              {step === 'power' || step === 'heat' ? <View style={s.art}><IntroArt key={step} kind={step} reduced={reduceMotion} size={190} /></View> : null}
              {step === 'done' ? <Animated.View style={{ transform: [{ scale: done.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }}><IntroArt kind="done" reduced={reduceMotion} size={200} /></Animated.View> : null}

              <Animated.View style={entryStyle}>
                <Text accessibilityRole="header" style={[s.title, width < 380 && s.titleSmall, (step === 'welcome' || step === 'done') && s.centerText]}>{title[step]}</Text>
                <Text style={[s.lead, (step === 'welcome' || step === 'done') && s.centerText]}>{lead[step]}</Text>
              </Animated.View>

              {step === 'welcome' ? <View style={s.form}>{([['zap', 'Brug strømmen, når den er billig'], ['activity', 'Følg el og varme i dit eget tempo'], ['trash-2', 'Få besked før skraldet bliver hentet']] as const).map(([icon, text], order) =>
                <Animated.View key={icon} style={[s.benefit, stagger(order + 1)]}><View style={s.benefitIcon}><AppIcon name={icon} size={18} color={colors.primary} /></View><Text style={s.benefitText}>{text}</Text></Animated.View>)}</View> : null}

              {step === 'name' ? <Animated.View style={[s.form, stagger(1)]}>
                {profileLoading ? <ActivityIndicator color={colors.primary} /> : null}
                {profileError ? <><Text style={s.error}>{profileError}</Text><Pressable style={s.quiet} onPress={() => setProfileRetry(v => v + 1)}><Text style={s.link}>Prøv igen</Text></Pressable></> : null}
                <View style={s.inputGroup}>
                  <TextInput accessibilityLabel="Fornavn" autoComplete="given-name" textContentType="givenName" autoCapitalize="words" autoCorrect={false} maxLength={80} value={first} onChangeText={setFirst} editable={!locked && !profileLoading} style={s.inputTop} placeholder="Fornavn" placeholderTextColor={colors.muted} returnKeyType="next" />
                  <TextInput accessibilityLabel="Efternavn" autoComplete="family-name" textContentType="familyName" autoCapitalize="words" autoCorrect={false} maxLength={100} value={last} onChangeText={setLast} editable={!locked && !profileLoading} style={s.inputBottom} placeholder="Efternavn" placeholderTextColor={colors.muted} returnKeyType="done" onSubmitEditing={() => void next()} />
                </View>
                {first.trim() ? <View style={s.preview} accessibilityLabel={`Sådan hilser vi: ${greeting()}, ${first.trim()}`}>
                  <View style={s.avatar}><Text style={s.avatarText}>{(first.trim()[0]! + (last.trim()[0] ?? '')).toUpperCase()}</Text></View>
                  <View style={s.flex}><Text style={s.previewLabel}>Sådan ser det ud</Text><Text style={s.previewText}>{greeting()}, {first.trim()}</Text></View>
                </View> : null}
              </Animated.View> : null}

              {step === 'address' ? <Animated.View style={[s.form, stagger(1)]}>
                <View style={s.search}><AppIcon name="search" size={18} color={colors.muted} />
                  <TextInput accessibilityLabel="Søg efter din adresse" autoComplete="street-address" textContentType="fullStreetAddress" autoCorrect={false} value={query} onChangeText={editAddress} editable={!locked} style={s.searchInput} placeholder="Vej og husnummer" placeholderTextColor={colors.muted} returnKeyType="search" />
                  {addressBusy ? <ActivityIndicator size="small" color={colors.muted} /> : query ? <Pressable accessibilityRole="button" accessibilityLabel="Ryd adresse" onPress={() => editAddress('')} hitSlop={10}><AppIcon name="x" size={17} color={colors.muted} /></Pressable> : null}
                </View>
                {suggestions.length ? <View style={s.list}>{suggestions.map((item, order) => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`${item.searchText ? 'Søg videre i' : 'Vælg'} ${item.text}`} onPress={() => { Keyboard.dismiss(); void chooseAddress(item); }} style={[s.result, order > 0 && s.toggleLine]}>
                  <AppIcon name="map-pin" size={17} color={colors.muted} /><Text style={s.resultText}>{item.text}</Text><AppIcon name={item.searchText ? 'chevron-right' : 'check'} size={17} color={item.searchText ? colors.muted : colors.primary} />
                </Pressable>)}</View> : null}
                {addressError ? <Text style={s.error}>{addressError}</Text> : null}
                {address ? <Animated.View style={[s.houseCard, { opacity: houseLoading ? 1 : reveal, transform: [{ scale: houseLoading ? 1 : reveal.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}>
                  {house.photo ? <View style={s.photo}><Image source={{ uri: house.photo }} resizeMode="contain" style={[s.photoImage, !photoReady && { opacity: 0 }]} onLoad={() => setPhotoReady(true)} onError={() => setHouse(current => ({ ...current, photo: undefined }))} />
                    {house.marker && photoReady ? <View pointerEvents="none" style={[s.pinAt, { left: `${house.marker.x * 100}%`, top: `${house.marker.y * 100}%` }]}><View style={s.pin} /></View> : null}
                    <View style={s.photoBadge}><AppIcon name="home" size={13} color={colors.ink} /><Text style={s.photoBadgeText}>Vi fandt dit hus</Text></View></View> : null}
                  <View style={s.houseBody}>
                    <Text style={s.houseAddress}>{address.text}</Text>
                    {houseLoading ? <View style={s.row}><ActivityIndicator size="small" color={colors.primary} /><Text style={s.choiceText}>Henter oplysninger om huset…</Text></View>
                      : house.summary ? <Text style={s.houseSummary}>{house.summary}</Text> : null}
                    <View style={s.row}><AppIcon name="zap" size={15} color={colors.muted} /><Text style={s.choiceText}>{grid?.name ? `Netselskab: ${grid.name}` : addressBusy ? 'Finder dit netselskab…' : 'Netselskab findes'}</Text></View>
                    {gridWarning ? <><Text style={s.choiceText}>{gridWarning}</Text><Pressable disabled={addressBusy} style={s.quiet} onPress={() => address && void chooseAddress(address)}><Text style={s.link}>Prøv igen</Text></Pressable></> : null}
                  </View>
                </Animated.View> : null}
              </Animated.View> : null}

              {step === 'price' ? <Animated.View style={[s.form, stagger(1)]}>
                <View style={s.card}>
                  <Text style={s.cardLabel}>Dagens priser med dine grænser</Text>
                  {pricesLoading ? <View style={[s.bars, s.barsLoading]}><ActivityIndicator color={colors.primary} /></View>
                    : hours.length >= 12 ? <View accessible accessibilityLabel={`Med dine grænser er strømmen billig i ${hoursText(counts.cheap)} og dyr i ${hoursText(counts.expensive)} i dag.`} style={s.bars}>
                      {Array.from({ length: 24 }, (_, hour) => { const item = hours.find(entry => entry.hour === hour); const tone = item ? priceLevel(item.price, limits) : null;
                        return <View key={hour} style={s.barSlot}><View style={[s.bar, { height: item ? Math.max(6, item.price / maxPrice * 92) : 4, backgroundColor: tone ? level[tone] : colors.line }]} /></View>; })}
                    </View> : <View style={s.scaleOnly}><View style={[s.scalePart, { flex: limits.cheapBelow, backgroundColor: level.low }]} /><View style={[s.scalePart, { flex: limits.expensiveFrom - limits.cheapBelow, backgroundColor: level.medium }]} /><View style={[s.scalePart, { flex: limits.expensiveFrom * 0.5, backgroundColor: level.high }]} /></View>}
                  {hours.length >= 12 ? <View style={s.axis}>{['00', '06', '12', '18', '24'].map(label => <Text key={label} style={s.axisText}>{label}</Text>)}</View> : null}
                  {hours.length >= 12 ? <View style={s.chips}>
                    <View style={s.chip}><View style={[s.dot, { backgroundColor: level.low }]} /><Text style={[s.chipText, { color: levelInk.low }]}>Billig {hoursText(counts.cheap)}</Text></View>
                    <View style={s.chip}><View style={[s.dot, { backgroundColor: level.high }]} /><Text style={[s.chipText, { color: levelInk.high }]}>Dyr {hoursText(counts.expensive)}</Text></View>
                  </View> : pricesFailed && !pricesLoading ? <Text style={s.choiceText}>Vi kunne ikke hente dagens priser lige nu. Vælg dine grænser alligevel.</Text> : null}
                </View>
                <View style={s.steppers}>
                  {([['cheapBelow', 'Billig under', levelInk.low], ['expensiveFrom', 'Dyr fra', levelInk.high]] as const).map(([key, label, ink]) => <View key={key} style={s.stepper}>
                    <Text style={[s.stepperLabel, { color: ink }]}>{label}</Text>
                    <Text style={s.stepperValue}>{kr(limits[key])}<Text style={s.stepperUnit}> kr</Text></Text>
                    <View style={s.stepperButtons}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: 10 øre lavere`} onPress={() => nudge(key, -0.1)} style={s.stepperButton}><AppIcon name="minus" size={18} color={colors.ink} /></Pressable>
                      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: 10 øre højere`} onPress={() => nudge(key, 0.1)} style={s.stepperButton}><AppIcon name="plus" size={18} color={colors.ink} /></Pressable>
                    </View>
                  </View>)}
                </View>
                <Text style={s.choiceText}>{limitsChosen ? 'Prisen er den du betaler pr. kWh, med net og afgifter.' : 'Vores forslag ud fra dagens priser. Juster, så det passer dig.'}</Text>
              </Animated.View> : null}

              {step === 'car' ? <Animated.View style={[s.form, stagger(1)]}>
                <View accessibilityRole="radiogroup" style={s.choices}>
                  <Choice selected={ev === true} icon="ev-charging" title="Ja" text="Vi finder de billigste ladetimer" onPress={() => { setEv(true); setError(''); }} />
                  <Choice selected={ev === false} icon="home" title="Nej" text="Du kan altid tilføje en senere" onPress={() => { setEv(false); setError(''); }} />
                </View>
                {ev ? <View style={s.card}>
                  <Text style={s.cardLabel}>Hvor mange timer lader bilen typisk?</Text>
                  <Segmented label="Timer" value={chargeHours} onChange={setChargeHours} options={['1', '2', '3', '4', '5', '6'].map(value => ({ value, label: value }))} />
                  <Text style={[s.cardLabel, { marginTop: 8 }]}>Bilen skal være klar kl.</Text>
                  <View style={s.timeRow}>
                    <Pressable accessibilityRole="button" accessibilityLabel="En time tidligere" onPress={() => setReadyBy(value => (value + 23) % 24)} style={s.stepperButton}><AppIcon name="minus" size={18} color={colors.ink} /></Pressable>
                    <Text accessibilityLiveRegion="polite" style={s.time}>{hourText(readyBy)}:00</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel="En time senere" onPress={() => setReadyBy(value => (value + 1) % 24)} style={s.stepperButton}><AppIcon name="plus" size={18} color={colors.ink} /></Pressable>
                  </View>
                </View> : null}
              </Animated.View> : null}

              {step === 'alerts' ? <Animated.View style={[s.form, stagger(1)]}>
                <View style={s.list}>
                  <Toggle first on={alerts.low} icon="zap" title="Billig strøm" text={`Når prisen er under ${kr(limits.cheapBelow)} kr`} onChange={low => setAlerts(current => ({ ...current, low }))} />
                  <Toggle on={alerts.high} icon="trending-up" title="Dyr strøm" text={`Før prisen går over ${kr(limits.expensiveFrom)} kr`} onChange={high => setAlerts(current => ({ ...current, high }))} />
                  <Toggle on={alerts.waste} icon="trash-2" title="Affald" text="Dagen før skraldet bliver hentet" onChange={waste => setAlerts(current => ({ ...current, waste }))} />
                  {ev ? <Toggle on={alerts.charging} icon="ev-charging" title="Opladning" text={`Billigste ${chargeHours} timer før kl. ${hourText(readyBy)}`} onChange={charging => setAlerts(current => ({ ...current, charging }))} /> : null}
                </View>
                <Text style={s.choiceText}>Telefonen spørger om lov til at sende notifikationer, når du trykker Fortsæt.</Text>
              </Animated.View> : null}

              {step === 'power' ? <Animated.View style={[s.form, stagger(1)]}>
                {power.state === 'done' ? <View style={s.success}><View style={s.successIcon}><AppIcon name="check" size={18} color={colors.white} /></View><Text style={s.successText}>Eloverblik er forbundet</Text></View> : <>
                  <Pressable accessibilityRole="button" disabled={locked || power.state === 'loading'} onPress={() => void (power.state === 'pending' ? power.check() : power.connect())} style={[s.action, (locked || power.state === 'loading') && s.disabled]}>
                    {power.busy || power.state === 'loading' ? <ActivityIndicator color={colors.white} /> : <><Text style={s.actionText}>{power.state === 'pending' ? 'Tjek godkendelsen' : 'Forbind med MitID'}</Text><AppIcon name="external-link" size={20} color={colors.white} /></>}
                  </Pressable>
                  {power.state === 'pending' ? <Pressable disabled={locked} style={s.quiet} onPress={() => void power.connect()}><Text style={s.link}>Åbn Eloverblik igen</Text></Pressable> : null}
                </>}
                {power.state === 'done' ? <ElectricityImportProgress /> : null}
                {power.message ? <Text accessibilityLiveRegion="polite" style={s.choiceText}>{power.message}</Text> : null}
                {power.error ? <><Text accessibilityRole="alert" style={s.error}>{power.error}</Text><Pressable disabled={locked} style={s.quiet} onPress={() => void power.check()}><Text style={s.link}>Tjek igen</Text></Pressable></> : null}
                <EloverblikDataInformation meterIds={vault.data.meters.map(meter => meter.metering_point_id)} />
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: help }} style={s.quiet} onPress={() => setHelp(v => !v)}><Text style={s.link}>Har du allerede givet fuldmagt?</Text></Pressable>
                {help ? <ExistingAuthorizationHelp /> : null}
              </Animated.View> : null}

              {step === 'heat' ? <Animated.View style={[s.form, stagger(1)]}>
                {heatStatusError ? <><Text style={s.error}>{heatStatusError}</Text><Pressable onPress={() => setHeatRetry(value => value + 1)} style={s.quiet}><Text style={s.link}>Tjek igen</Text></Pressable></> : null}
                {heatWarning ? <Text style={s.choiceText}>{heatWarning}</Text> : null}
                {heat === 'loading' ? <ActivityIndicator color={colors.primary} /> : heat === 'done' ? <View style={s.success}><View style={s.successIcon}><AppIcon name="check" size={18} color={colors.white} /></View><Text style={s.successText}>Sønderborg Varme er forbundet</Text></View> : <>
                  <View style={s.inputGroup}>
                    <TextInput accessibilityLabel="Kundenummer til Sønderborg Varme" value={username} onChangeText={setUsername} keyboardType="number-pad" autoCapitalize="none" autoCorrect={false} editable={!locked} style={s.inputTop} placeholder="Kundenummer" placeholderTextColor={colors.muted} />
                    <TextInput accessibilityLabel="Kode fra varmeregningen" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" autoCorrect={false} editable={!locked} style={s.inputBottom} placeholder="Kode fra varmeregningen" placeholderTextColor={colors.muted} />
                  </View>
                  <Text style={s.choiceText}>Begge dele står på din varmeregning. Koden gemmes krypteret.</Text>
                  <Pressable accessibilityRole="button" disabled={locked || !username.trim() || !password} onPress={() => void run(async () => { const result = await syncHeating(vault, { username: username.trim(), password }, true); if (mounted.current) { setHeat('done'); setHeatStatusError(''); setHeatWarning(result?.warning ?? ''); setPassword(''); } })} style={[s.action, (locked || !username.trim() || !password) && s.disabled]}>
                    {busy ? <ActivityIndicator color={colors.white} /> : <Text style={s.actionText}>Forbind varme</Text>}
                  </Pressable>
                </>}
              </Animated.View> : null}

              {step === 'done' ? <View style={s.form}>
                <View style={s.list}>{([
                  ['map-pin', address?.text ?? ''],
                  ['zap', `Billig under ${kr(limits.cheapBelow)} kr, dyr fra ${kr(limits.expensiveFrom)} kr`],
                  ...(ev ? [['ev-charging', `Elbil klar kl. ${hourText(readyBy)}, ${chargeHours} timers ladning`]] : []),
                  ['bell', [alerts.low && 'billig strøm', alerts.high && 'dyr strøm', alerts.waste && 'affald', ev && alerts.charging && 'opladning'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase()) || 'Ingen påmindelser'],
                  ['activity', power.state === 'done' ? 'Elforbrug forbundet' : 'Elforbrug kan forbindes senere under El'],
                ] as [AppIconName, string][]).map(([icon, text], order) => <Animated.View key={icon} style={[s.summary, order > 0 && s.toggleLine, stagger(order + 1)]}>
                  <View style={s.toggleIcon}><AppIcon name={icon} size={18} color={colors.primary} /></View><Text style={s.summaryText}>{text}</Text>
                </Animated.View>)}</View>
                {notificationNote ? <Text style={s.choiceText}>{notificationNote}</Text> : null}
                {previewMode ? <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: dontShow }} onPress={() => setDontShow(v => !v)} style={s.row}><AppIcon name={dontShow ? 'check' : 'square'} size={20} color={colors.primary} /><Text style={s.choiceText}>Vis ikke introen igen</Text></Pressable> : null}
              </View> : null}

              {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
            </View>
          </ScrollView>

          <View style={s.footer}>
            <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} accessibilityState={{ disabled: !ready || locked, busy }} disabled={!ready || locked} onPress={() => void next()}
              style={[s.primary, provider && !providerDone && s.secondary, (!ready || locked) && s.disabled]}>
              {busy && !provider ? <ActivityIndicator color={colors.white} /> : <Text style={[s.primaryText, provider && !providerDone && s.secondaryText]}>{nextLabel}</Text>}
              {!busy && !(provider && !providerDone) ? <AppIcon name="arrow-right" size={20} color={colors.white} /> : null}
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  </Modal>;
}

const s = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', backgroundColor: colors.paper }, safe: { flex: 1, width: '100%', alignItems: 'center' }, page: { flex: 1, width: '100%', maxWidth: 560, paddingHorizontal: 20 },
  flex: { flex: 1, minWidth: 0 }, row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  top: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -10 },
  track: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.line, overflow: 'hidden' }, fill: { height: 6, borderRadius: 3, backgroundColor: colors.primary },
  count: { width: 34, textAlign: 'right', fontFamily: 'Nunito_700Bold', fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  scrollContent: { flexGrow: 1, paddingTop: 12, paddingBottom: 24 }, centered: { justifyContent: 'center' }, body: { width: '100%' },
  hero: { width: '100%', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  art: { width: '100%', alignItems: 'center', marginBottom: 4 },
  title: { fontFamily: 'Nunito_700Bold', fontSize: 34, lineHeight: 40, letterSpacing: -0.6, color: colors.ink }, titleSmall: { fontSize: 29, lineHeight: 35 }, centerText: { textAlign: 'center' },
  lead: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.muted, marginTop: 10 },
  form: { marginTop: 24, gap: 14 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 20, padding: 14 },
  benefitIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  benefitText: { flex: 1, fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 21, color: colors.ink },
  inputGroup: { backgroundColor: colors.white, borderRadius: 20, overflow: 'hidden' },
  inputTop: { minHeight: 58, paddingHorizontal: 18, fontFamily: 'Nunito_600SemiBold', fontSize: 18, color: colors.ink, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  inputBottom: { minHeight: 58, paddingHorizontal: 18, fontFamily: 'Nunito_600SemiBold', fontSize: 18, color: colors.ink },
  preview: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.primarySoft, borderRadius: 20, padding: 16 },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }, avatarText: { fontFamily: 'Nunito_700Bold', fontSize: 17, color: colors.primary },
  previewLabel: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.primary }, previewText: { fontFamily: 'Nunito_700Bold', fontSize: 20, lineHeight: 26, color: colors.ink },
  search: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 20, paddingHorizontal: 16 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 56, fontFamily: 'Nunito_600SemiBold', fontSize: 17, color: colors.ink },
  list: { backgroundColor: colors.white, borderRadius: 20, overflow: 'hidden' },
  result: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 }, resultText: { flex: 1, fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 21, color: colors.ink },
  houseCard: { backgroundColor: colors.white, borderRadius: 24, overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 4 / 3, backgroundColor: colors.primarySoft }, photoImage: { width: '100%', height: '100%' },
  pinAt: { position: 'absolute', width: 32, height: 32, marginLeft: -16, marginTop: -16, borderRadius: 16, backgroundColor: 'rgba(223,53,67,0.22)', alignItems: 'center', justifyContent: 'center' }, pin: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#DF3543', borderWidth: 3, borderColor: colors.white },
  photoBadge: { position: 'absolute', left: 12, top: 12, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.95)', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  photoBadgeText: { fontFamily: 'Nunito_700Bold', fontSize: 13, color: colors.ink },
  houseBody: { padding: 16, gap: 8 }, houseAddress: { fontFamily: 'Nunito_700Bold', fontSize: 17, lineHeight: 23, color: colors.ink }, houseSummary: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 21, color: colors.ink },
  card: { backgroundColor: colors.white, borderRadius: 24, padding: 18, gap: 10 }, cardLabel: { fontFamily: 'Nunito_700Bold', fontSize: 15, color: colors.ink },
  bars: { height: 100, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }, barsLoading: { alignItems: 'center', justifyContent: 'center' },
  barSlot: { flex: 1, justifyContent: 'flex-end' }, bar: { width: '100%', borderRadius: 4 },
  axis: { flexDirection: 'row', justifyContent: 'space-between' }, axisText: { fontFamily: 'Nunito_500Medium', fontSize: 11, color: colors.muted },
  scaleOnly: { height: 12, borderRadius: 6, overflow: 'hidden', flexDirection: 'row', gap: 2 }, scalePart: { height: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.paper, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  dot: { width: 8, height: 8, borderRadius: 4 }, chipText: { fontFamily: 'Nunito_700Bold', fontSize: 13 },
  steppers: { flexDirection: 'row', gap: 10 }, stepper: { flex: 1, backgroundColor: colors.white, borderRadius: 24, padding: 16, gap: 4 },
  stepperLabel: { fontFamily: 'Nunito_700Bold', fontSize: 14 }, stepperValue: { fontFamily: 'Nunito_700Bold', fontSize: 30, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }, stepperUnit: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.muted },
  stepperButtons: { flexDirection: 'row', gap: 8, marginTop: 6 }, stepperButton: { flex: 1, minHeight: 44, minWidth: 44, borderRadius: 14, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  choices: { gap: 10 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.white, borderRadius: 24, padding: 16, borderWidth: 2, borderColor: colors.white },
  choiceOn: { borderColor: colors.primary }, choiceIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }, choiceIconOn: { backgroundColor: colors.primary },
  choiceTitle: { fontFamily: 'Nunito_700Bold', fontSize: 18, color: colors.ink }, choiceText: { fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }, radioOn: { borderColor: colors.primary }, radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.primary },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, time: { flex: 2, textAlign: 'center', fontFamily: 'Nunito_700Bold', fontSize: 30, color: colors.ink, fontVariant: ['tabular-nums'] },
  toggle: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 }, toggleLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  toggleIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }, toggleTitle: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink },
  summary: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 10 }, summaryText: { flex: 1, fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 21, color: colors.ink },
  success: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.white, borderRadius: 20, padding: 16 }, successIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }, successText: { flex: 1, fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink },
  action: { minHeight: 56, paddingHorizontal: 22, borderRadius: 28, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, actionText: { color: colors.white, fontSize: 16, fontFamily: 'Nunito_700Bold' },
  error: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.error, marginTop: 8 }, link: { fontFamily: 'Nunito_700Bold', color: colors.primary, fontSize: 15 }, quiet: { minHeight: 44, justifyContent: 'center' },
  footer: { paddingTop: 8, paddingBottom: 16 },
  primary: { minHeight: 58, borderRadius: 29, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, primaryText: { fontFamily: 'Nunito_700Bold', fontSize: 17, color: colors.white },
  secondary: { backgroundColor: colors.white }, secondaryText: { color: colors.ink }, disabled: { opacity: 0.45 },
});
