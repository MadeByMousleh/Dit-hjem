import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from './AppText';
import { AppIcon } from './AppIcon';
import { HapticPressable as Pressable } from './HapticPressable';
import { Disclosure } from './Disclosure';
import { PageCard, pageCardStyles } from './PageCard';
import { colors } from '../styles/theme';
import type { HeatHistory } from '../services/private-heating';
import type { useEforsyning } from '../hooks/useEforsyning';

const zone = 'Europe/Copenhagen';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const clock = new Intl.DateTimeFormat('da-DK', { timeZone: zone, hour: '2-digit', minute: '2-digit' });
const longDate = new Intl.DateTimeFormat('da-DK', { timeZone: zone, day: 'numeric', month: 'long' });

export function updatedText(at: string, now = Date.now()) {
  const time = Date.parse(at);
  if (!Number.isFinite(time)) return '';
  const day = dayKey.format(time);
  if (day === dayKey.format(now)) return `Opdateret i dag kl. ${clock.format(time)}`;
  if (day === dayKey.format(now - 86400000)) return `Opdateret i går kl. ${clock.format(time)}`;
  return `Opdateret ${longDate.format(time)}`;
}

// Login form only: used on its own when the heat card lives on the dashboard.
export function HeatingLoginForm({ heat, onDone }: { heat: ReturnType<typeof useEforsyning>; onDone?: () => void }) {
  const ready = !heat.loading && !!heat.username && !!heat.password;
  return <View style={s.form}>
    <Text style={pageCardStyles.secondary}>Kundenummer og kode står på din varmeregning. Dit login gemmes sikkert, så du ikke skal skrive det igen.</Text>
    <Text nativeID="heat-customer-label" style={s.label}>Kundenummer</Text>
    <TextInput accessibilityLabel="Kundenummer" accessibilityLabelledBy="heat-customer-label" placeholder="F.eks. 123456" keyboardType="number-pad" autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username"
      value={heat.username} onChangeText={heat.setUsername} editable={!heat.loading} style={s.input} placeholderTextColor={colors.muted} />
    <Text nativeID="heat-code-label" style={s.label}>Kode fra varmeregningen</Text>
    <TextInput accessibilityLabel="Kode fra varmeregningen" accessibilityLabelledBy="heat-code-label" secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="password" textContentType="password"
      value={heat.password} onChangeText={heat.setPassword} editable={!heat.loading} style={s.input} />
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ready, busy: heat.loading }} disabled={!ready}
      onPress={() => { void heat.login().then(success => { if (success) onDone?.(); }); }} style={[s.button, !ready && s.buttonDisabled]}>
      <Text style={s.buttonText}>{heat.loading ? 'Forbinder…' : 'Forbind varme'}</Text>
    </Pressable>
  </View>;
}

export function HeatingConnection({ heat, history }: { heat: ReturnType<typeof useEforsyning>; history?: HeatHistory }) {
  const [editing, setEditing] = useState(false);
  const form = heat.connected === false || editing;
  return <PageCard testID="heat-connection" icon="home" title="Sønderborg Varme">
    {heat.connected === true && !editing ? <View style={s.status}>
      <View style={s.check}><AppIcon name="check" size={14} color={colors.white} /></View>
      <Text style={s.statusText}>{history ? `Forbundet. ${updatedText(history.fetchedAt)}` : 'Forbundet. Vi henter dine målinger.'}</Text>
    </View> : null}
    {form ? <HeatingLoginForm heat={heat} onDone={() => setEditing(false)} /> : null}
    {heat.error ? <Text accessibilityRole="alert" style={s.error}>{heat.error}</Text> : null}
    <View style={s.actions}>
      {heat.connected === true && !editing ? <Pressable accessibilityRole="button" disabled={heat.loading} onPress={() => void heat.refresh()} style={s.action}>
        <AppIcon name="refresh-cw" size={16} color={colors.primary} /><Text style={pageCardStyles.linkText}>{heat.loading ? 'Opdaterer…' : history ? 'Opdater' : 'Hent varmedata'}</Text>
      </Pressable> : null}
      {heat.connected === null && !heat.loading ? <Pressable accessibilityRole="button" onPress={() => void heat.refresh()} style={s.action}>
        <AppIcon name="refresh-cw" size={16} color={colors.primary} /><Text style={pageCardStyles.linkText}>Kontrollér forbindelse</Text>
      </Pressable> : null}
      {heat.connected === true ? <Pressable accessibilityRole="button" disabled={heat.loading} onPress={() => { heat.setPassword(''); setEditing(value => !value); }} style={s.action}>
        <AppIcon name={editing ? 'x' : 'key'} size={16} color={colors.primary} /><Text style={pageCardStyles.linkText}>{editing ? 'Annuller' : 'Skift login'}</Text>
      </Pressable> : null}
    </View>
    {history ? <CustomerDetails history={history} /> : null}
  </PageCard>;
}

function CustomerDetails({ history }: { history: HeatHistory }) {
  const customer = history.customer ?? null;
  const details = [
    ['Kundenummer', customer?.customerNumber ?? history.installation.split('/')[0] ?? null],
    ['Forbrugernummer', customer?.consumerNumber ?? null],
    ['Installationsnummer', customer?.installationNumber ?? null],
    ['Målernummer', customer?.meterNumber ?? null],
  ].filter((item): item is [string, string] => !!item[1]);
  const address = [customer?.address, [customer?.postalCode, customer?.city].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return <View style={s.details}>
    <Disclosure title="Kundeoplysninger">
      {address ? <View style={s.addressRow}><AppIcon name="map-pin" size={15} color={colors.muted} /><Text style={s.address}>{address}</Text></View> : null}
      <View style={s.grid}>{details.map(([label, value]) => <View key={label} style={s.metric}><Text style={s.metricLabel}>{label}</Text><Text selectable style={s.metricValue}>{value}</Text></View>)}</View>
      {!customer ? <Text style={pageCardStyles.secondary}>Tryk Opdater for at hente adresse og måler.</Text> : null}
    </Disclosure>
  </View>;
}

const s = StyleSheet.create({
  status: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  statusText: { flex: 1, fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.ink },
  form: { gap: 8 },
  label: { fontFamily: 'Nunito_700Bold', fontSize: 13, color: colors.ink, marginTop: 8 },
  input: { fontFamily: 'Nunito_500Medium', fontSize: 16, minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, color: colors.ink, backgroundColor: colors.white },
  button: { minHeight: 48, backgroundColor: colors.primary, borderRadius: 24, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  buttonDisabled: { opacity: 0.5 },
  buttonText: { fontFamily: 'Nunito_700Bold', fontSize: 15, color: colors.white },
  error: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.error },
  actions: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44 },
  details: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  address: { flex: 1, fontFamily: 'Nunito_500Medium', fontSize: 14, color: colors.ink, lineHeight: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 },
  metric: { width: '50%', paddingRight: 8 },
  metricLabel: { fontFamily: 'Nunito_500Medium', fontSize: 12, lineHeight: 16, color: colors.muted },
  metricValue: { fontFamily: 'Nunito_700Bold', fontSize: 14, color: colors.ink, marginTop: 2 },
});
