import { useState, type RefObject } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MessageSkeleton } from './MessageSkeleton';
import { AppText as Text } from './AppText';
import { AppIcon } from './AppIcon';
import { PinnedElectricityWidgets, type ElectricityWidgetData } from './ElectricityWidgets';
import { DashboardEditor } from './DashboardEditor';
import { colors } from '../styles/theme';
import { dashboardMessage } from './WidgetGlance';
import { defaultPriceLimits, validPriceLimits } from '../utils/priceLimits';
import type { PricePoint } from '../prices';
import type { useElectricityWidgets } from '../hooks/useElectricityWidgets';
import type { ElectricityWidgetId } from '../utils/electricityWidgets';
import type { WidgetDragScroll } from './DraggableWidgetList';

const zone = 'Europe/Copenhagen';
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
const longDate = new Intl.DateTimeFormat('da-DK', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long' });

function greeting(now: number) {
  const hour = Number(hourOf.format(now));
  return hour < 5 ? 'God nat' : hour < 10 ? 'God morgen' : hour < 12 ? 'God formiddag' : hour < 18 ? 'God eftermiddag' : 'God aften';
}

export function DashboardOverview({ isMobile, profileName, now, prices, isSample, loading, sampleMessage, widgetPreferences, widgetData, onManageWidgets, onOpenWidget, dismissRef, onScrubChange, dragScroll, onDragChange }: {
  isMobile: boolean; profileName?: string; now: number; prices?: PricePoint[]; isSample: boolean; loading: boolean; sampleMessage?: string;
  widgetPreferences: ReturnType<typeof useElectricityWidgets>; widgetData: ElectricityWidgetData;
  onManageWidgets: () => void; onOpenWidget?: (id: ElectricityWidgetId, anchor?: string) => void;
  dismissRef?: RefObject<(() => void) | null>; onScrubChange?: (active: boolean) => void; dragScroll?: WidgetDragScroll; onDragChange?: (active: boolean) => void;
}) {
  const firstName = profileName?.trim().split(/\s+/)[0];
  const [editing, setEditing] = useState(false);
  const date = longDate.format(now);
  const hasWidgets = widgetPreferences.pins.dashboard.length > 0;
  const stored = widgetPreferences.appearances?.priceChart?.priceLimits ?? widgetPreferences.appearances?.price?.priceLimits;
  const message = isSample ? undefined : dashboardMessage(prices ?? [], now, validPriceLimits(stored) ? stored : defaultPriceLimits);
  return <View style={[s.container, isMobile && s.containerMobile]}>
    <View style={s.header}>
      <View style={s.grow}>
        {editing ? <Text accessibilityRole="header" style={s.greeting}>Rediger overblik</Text> : <>
          <Text style={s.date}>{date[0]!.toUpperCase() + date.slice(1)}</Text>
          <Text accessibilityRole="header" style={s.greeting}>{greeting(now)}{firstName ? `, ${firstName}` : ''}</Text>
        </>}
      </View>
      {editing ? <Pressable accessibilityRole="button" onPress={() => setEditing(false)} style={({ pressed }) => [s.done, pressed && s.pressed]}><Text style={s.doneText}>Færdig</Text></Pressable>
        : <Pressable accessibilityRole="button" accessibilityLabel="Rediger overblik" onPress={() => setEditing(true)} style={({ pressed }) => [s.edit, pressed && s.pressed]}>
          <AppIcon name="edit-2" size={20} color={colors.ink} />
        </Pressable>}
    </View>

    {editing ? <DashboardEditor preferences={widgetPreferences} /> : <>
    {message ? <Text style={s.message}>{message}</Text> : isSample && loading ? <MessageSkeleton /> : null}

    {isSample && !loading ? <View style={s.notice}>
      <AppIcon name="wifi-off" size={16} color={colors.error} />
      <Text style={s.noticeText}>{sampleMessage ?? 'Elpriser er midlertidigt utilgængelige. Træk ned for at prøve igen.'}</Text>
    </View> : null}

    <PinnedElectricityWidgets location="dashboard" preferences={widgetPreferences} data={widgetData} onManage={onManageWidgets} onOpen={onOpenWidget}
      dismissRef={dismissRef} onScrubChange={onScrubChange} dragScroll={dragScroll} onDragChange={onDragChange} />
    {!hasWidgets ? <Pressable accessibilityRole="button" onPress={() => setEditing(true)} style={({ pressed }) => [s.empty, pressed && s.pressed]}>
      <View style={s.emptyIcon}><AppIcon name="plus" size={22} color={colors.primary} /></View>
      <Text style={s.emptyTitle}>Byg dit overblik</Text>
    </Pressable> : null}
    </>}
  </View>;
}

const s = StyleSheet.create({
  container: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 20 },
  containerMobile: { paddingHorizontal: 20 },
  grow: { flex: 1, minWidth: 0 },
  pressed: { opacity: 0.8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 20, paddingBottom: 24 },
  date: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, lineHeight: 20, color: colors.muted },
  greeting: { fontFamily: 'Nunito_700Bold', fontSize: 25, lineHeight: 32, color: colors.ink, letterSpacing: -0.4 },
  message: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.ink, marginTop: -8, marginBottom: 24 },
  done: { minHeight: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  doneText: { fontFamily: 'Nunito_700Bold', fontSize: 15, color: colors.white },
  edit: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, backgroundColor: colors.errorSoft, borderRadius: 20, marginBottom: 16 },
  noticeText: { flex: 1, fontFamily: 'Nunito_500Medium', fontSize: 13, lineHeight: 18, color: colors.ink },
  empty: { backgroundColor: colors.white, borderRadius: 28, paddingVertical: 32, alignItems: 'center', gap: 12 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: 'Nunito_700Bold', fontSize: 17, lineHeight: 22, color: colors.ink },
});
