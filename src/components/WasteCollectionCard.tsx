import {AppText as Text} from './AppText';
import {HapticPressable as Pressable} from './HapticPressable';
import { AppIcon } from './AppIcon';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { WasteEvent, WasteHealth } from '../waste';
import { colors } from '../styles/theme';
import { PageCard, pageCardStyles as p } from './PageCard';
import { Chip, Value } from './WidgetGlance';
import { MessageSkeleton } from './MessageSkeleton';
import { LoadingState } from './LoadingState';
import { WasteReminderCard } from './WasteReminderCard';
import { longDate, wasteDays, wasteMessage, whenText, type WasteDay } from '../utils/wasteAdvice';
import type { useWasteReminder } from '../hooks/useWasteReminder';

const shortDate = (date: string) => new Date(`${date}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', timeZone: 'UTC' });

function Items({ day }: { day: WasteDay }) {
  return <View style={s.items}>{day.items.map(item => <View key={`${item.name}-${item.detail}`} style={s.item}>
    <View style={s.itemIcon}><AppIcon name="trash-2" size={16} color={colors.ink} /></View>
    <View style={s.itemCopy}><Text style={s.itemName}>{item.name}</Text>{item.detail ? <Text style={s.itemDetail}>{item.detail}</Text> : null}</View>
  </View>)}</View>;
}

// The whole Affald page: title, one sentence, the next collection, later ones and the reminder.
export function WasteCollectionCard({ events, error, loading = false, wasteHealth, onOpenProfile, hasAddress = true, reminder }: { events: WasteEvent[]; error: string; loading?: boolean; wasteHealth: WasteHealth | null; onOpenProfile?: () => void; hasAddress?: boolean; reminder?: ReturnType<typeof useWasteReminder> }) {
  const days = useMemo(() => wasteDays(events), [events]);
  const [next, ...later] = days;
  const message = wasteMessage(days);
  const missingAddress = !hasAddress && !loading;
  return <>
    <Text accessibilityRole="header" style={s.pageTitle}>Affald</Text>
    {loading ? <MessageSkeleton label="Henter næste tømning" />
      : message ? <Text style={s.message}>{message}</Text>
      : missingAddress ? <Text style={s.message}>Tilføj din adresse, så viser vi hvornår skraldet bliver hentet.</Text> : null}

    {loading ? <View style={p.card}><LoadingState label="Henter næste tømning" rows={2} /></View> : null}

    {!loading && next ? <PageCard testID="waste-next" icon="calendar" title="Næste tømning">
      <View style={s.valueLine}><Value metric={whenText(next)} /></View>
      <Chip icon="calendar" text={longDate(next.date)} />
      <Items day={next} />
    </PageCard> : null}

    {!loading && !next && (error || missingAddress) ? <PageCard testID="waste-empty" icon={missingAddress ? 'map-pin' : 'alert-circle'} title={missingAddress ? 'Din adresse mangler' : 'Ingen tømninger'}>
      <Text style={p.secondary}>{missingAddress ? 'Vi bruger din adresse til at finde kalenderen hos dit affaldsselskab.' : error}</Text>
      {onOpenProfile ? <Pressable accessibilityRole="button" onPress={onOpenProfile} style={s.button}><Text style={s.buttonText}>{missingAddress ? 'Tilføj adresse' : 'Tjek adressen i Profil'}</Text></Pressable> : null}
    </PageCard> : null}

    {!loading && later.length ? <PageCard testID="waste-later" icon="clock" title="Senere">
      {later.map(day => <View key={day.date} style={s.laterDay}>
        <View style={s.laterHead}><Text style={s.laterWhen}>{whenText(day)}</Text><Text style={s.laterDate}>{day.days > 1 && day.days < 7 ? shortDate(day.date) : longDate(day.date)}</Text></View>
        <Items day={day} />
      </View>)}
    </PageCard> : null}

    {reminder && !loading && next ? <WasteReminderCard reminder={reminder} /> : null}
    {!loading && next && wasteHealth?.provider ? <Text style={s.source}>Datoerne kommer fra {wasteHealth.provider}.</Text> : null}
  </>;
}

const s = StyleSheet.create({
  pageTitle: { fontFamily: 'Nunito_600SemiBold', fontSize: 30, lineHeight: 38, color: colors.ink },
  message: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.ink, marginTop: 6, marginBottom: 24 },
  valueLine: { flexDirection: 'row', alignItems: 'center' },
  items: { gap: 10, paddingTop: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  itemIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  itemCopy: { flex: 1, minWidth: 0 },
  itemName: { fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 20, color: colors.ink },
  itemDetail: { fontFamily: 'Nunito_500Medium', fontSize: 13, lineHeight: 18, color: colors.muted },
  laterDay: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  laterHead: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 },
  laterWhen: { fontFamily: 'Nunito_700Bold', fontSize: 17, lineHeight: 22, color: colors.ink },
  laterDate: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.muted },
  button: { minHeight: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  buttonText: { fontFamily: 'Nunito_700Bold', fontSize: 15, color: colors.white },
  source: { fontFamily: 'Nunito_500Medium', fontSize: 13, lineHeight: 18, color: colors.muted, textAlign: 'center', marginBottom: 16 },
});
