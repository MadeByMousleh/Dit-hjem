import { AppText as Text } from './AppText';
import { LoadingState } from './LoadingState';
import { HapticPressable as Pressable } from './HapticPressable';
import { AppIcon } from './AppIcon';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from '../styles/theme';
import { chartPalette } from '../styles/chartPalette';
import type { GridSupplier, PricePoint } from '../prices';
import type { useElectricityUsage } from '../hooks/useElectricityUsage';
import type { useElectricityWidgets } from '../hooks/useElectricityWidgets';
import type { ElectricityWidgetId } from '../utils/electricityWidgets';
import { useElectricityPatterns } from '../hooks/useElectricityPatterns';
import { useElectricityPriceShare } from '../hooks/useElectricityPriceShare';
import { WEEKDAYS } from '../services/electricity-patterns.mjs';
import { baselineShare, baselineTip, cheapShareVerdict, dayName, dayVerdict, electricityMessage, EVEN_CHEAP_SHARE, KETTLE_KWH, roundedWatts, type Verdict } from '../utils/electricityAdvice';
import { PageCard, pageCardStyles as h } from './PageCard';
import { Chip, Value } from './WidgetGlance';
import { MessageSkeleton } from './MessageSkeleton';
import { Disclosure } from './Disclosure';
import { SettingsGroup, SettingsRow } from './SettingsKit';
import { MonthlyUsageCard } from './MonthlyUsageCard';
import { ElectricityUsageCard } from './ElectricityUsageCard';
import { busiestWindow, ElectricityDailyCurve } from './ElectricityDailyCurve';
import { ElectricityPriceCard } from './ElectricityPriceCard';
import { ElectricityDetailsCard } from './ElectricityDetailsCard';
import { PinnedElectricityWidgets, type ElectricityWidgetData } from './ElectricityWidgets';

type Usage = ReturnType<typeof useElectricityUsage>;
type Patterns = ReturnType<typeof useElectricityPatterns>;
type Share = ReturnType<typeof useElectricityPriceShare>;
type Props = {
  usage: Usage; prices: PricePoint[]; supplier: GridSupplier; now: number;
  widgetData: ElectricityWidgetData; widgetPreferences: ReturnType<typeof useElectricityWidgets>;
  onScrubChange: (active: boolean) => void; onOpenWidgets: () => void; onOpenWidget: (id: ElectricityWidgetId, anchor?: string) => void;
};

const number = (value: number, digits = 1) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: digits }).format(value);
const percent = (share: number) => `${Math.round(share * 100)}${' '}%`;
const pad = (hour: number) => String(hour % 24).padStart(2, '0');
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);

function VerdictChip({ verdict }: { verdict: Verdict | null }) {
  return verdict ? <Chip icon={verdict.icon} tone={verdict.tone ?? undefined} text={verdict.text} /> : null;
}

// El under Mit hjem: the same shape as Varme. A title, one sentence that says what to do, then calm cards.
export function ElectricityPage(props: Props) {
  const householdId = props.usage.auth.householdId;
  return householdId ? <WithInsights key={`${props.usage.auth.session?.user.id}:${householdId}`} {...props} /> : <Layout {...props} patterns={null} share={null} />;
}

function WithInsights(props: Props) {
  const patterns = useElectricityPatterns(props.now);
  const share = useElectricityPriceShare(props.supplier, props.now);
  return <Layout {...props} patterns={patterns} share={share} />;
}

function Layout({ usage, prices, supplier, now, widgetData, widgetPreferences, onScrubChange, onOpenWidgets, onOpenWidget, patterns, share }: Props & { patterns: Patterns | null; share: Share | null }) {
  const latest = widgetData.latest, month = widgetData.month;
  const through = month.through ? Number(month.through.slice(-2)) : 0;
  const normalKwh = month.kwh && through ? month.kwh / through : null;
  const baselineRaw = patterns?.result?.baseline;
  const baseline = baselineRaw && baselineRaw.status !== 'insufficient_data' && baselineRaw.watts !== null && baselineRaw.kwhPerDay !== null
    ? { watts: baselineRaw.watts, kwhPerDay: baselineRaw.kwhPerDay, status: baselineRaw.status, changed: baselineRaw.changed } : null;
  const shareResult = share?.result && share.result.completeDays >= 7 ? share.result : null;
  const cheapShare = shareResult?.shares && shareResult.flatDays !== shareResult.completeDays ? shareResult.shares.cheap : null;
  const hasReadings = usage.connected === true || !!usage.usage?.points.some(point => point.kwh != null) || !!usage.monthlyUsage?.points.some(point => point.kwh != null);
  const latestDay = latest.anchor && latest.kwh !== undefined ? { date: latest.anchor, kwh: latest.kwh } : null;
  const message = electricityMessage({ latest: latestDay, normalKwh, baseline, cheapShare, connected: usage.connected }, now);
  const waiting = !message && (usage.connected === null || !!latest.loading);

  return <>
    <Text accessibilityRole="header" style={s.pageTitle}>El</Text>
    {message ? <Text style={s.message}>{message}</Text>
      : waiting ? <MessageSkeleton label="Henter dit elforbrug" />
      : hasReadings ? <Text style={s.message}>Vi venter på dine første hele døgn fra Eloverblik.</Text> : null}
    {latestDay ? <LatestDayCard kwh={latestDay.kwh} title={dayName(latestDay.date, now)} metric={latest.metric ?? number(latestDay.kwh)} normalKwh={normalKwh} cost={latest.support} />
      : latest.loading ? <View style={h.card}><LoadingState label="Henter seneste døgn" rows={2} /></View> : null}
    {hasReadings ? <MonthlyUsageCard live={month} now={now} data={usage.monthlyUsage} currentMonthDays={usage.currentMonthDays} previousMonthDays={usage.previousMonthDays} loading={usage.monthlyLoading} error={usage.monthlyError} agreements={usage.agreements.records} gridSupplier={supplier} /> : null}
    <ElectricityUsageCard {...usage} prices={prices} gridSupplierName={supplier.name} gridSupplier={supplier} onScrubChange={onScrubChange} />
    {patterns && hasReadings ? <PatternCards patterns={patterns} onScrubChange={onScrubChange} /> : null}
    {baseline ? <BaselineCard baseline={baseline} normalKwh={normalKwh} /> : null}
    {share && hasReadings ? <CheapHoursCard share={share} area={supplier.area} /> : null}
    <PinnedElectricityWidgets location="electricity" preferences={widgetPreferences} data={widgetData} onManage={onOpenWidgets} onOpen={onOpenWidget} />
    <ElectricityPriceCard key={usage.auth.householdId} householdId={usage.auth.householdId} agreements={usage.agreements} />
    <ElectricityDetailsCard meters={usage.meters} />
    <SettingsGroup><SettingsRow first icon="grid" title="Widgets" note="Vælg kort til dit overblik" onPress={onOpenWidgets} accessibilityLabel="Åbn widgets. Vælg kort til dit overblik" /></SettingsGroup>
  </>;
}

// The last complete day against this month's normal day, with one tangible picture of the amount.
function LatestDayCard({ kwh, title, metric, normalKwh, cost }: { kwh: number; title: string; metric: string; normalKwh: number | null; cost?: string }) {
  const kettles = Math.round(kwh / KETTLE_KWH);
  return <PageCard testID="el-latest" icon="activity" title={title}>
    <View style={s.between}><Value metric={metric} unit="kWh" tiny />{cost ? <Text style={h.secondary}>{cost.replace('kr.', 'kr')}</Text> : null}</View>
    <VerdictChip verdict={dayVerdict(kwh, normalKwh)} />
    {kettles > 0 ? <View style={s.funRow}><AppIcon name="kettle" size={16} color={colors.muted} /><Text style={s.fun}>Det samme som at koge {number(kettles, 0)} kander vand</Text></View> : null}
  </PageCard>;
}

// When in the day, and which day in the week, the house uses the most.
function PatternCards({ patterns, onScrubChange }: { patterns: Patterns; onScrubChange: (active: boolean) => void }) {
  const { result, loading, error, progress, refresh } = patterns;
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  if (loading && !result) return <PageCard testID="el-day-loading" icon="clock" title="Døgnet"><LoadingState label={`Læser din historik, ${progress} procent`} variant="line-chart" /></PageCard>;
  if (!result?.completeDays) return error ? <PageCard icon="clock" title="Døgnet"><Text accessibilityRole="alert" style={h.secondary}>{error}</Text></PageCard> : null;
  const ready = result.status === 'ready';
  // Same window as the dashed field in the curve, so the value and the picture agree.
  const peak = busiestWindow(result.hours);
  const even = !peak;
  const dayValue = !ready ? 'Foreløbigt' : peak ? `${pad(peak.start)}–${pad(peak.end)}` : 'Jævnt';
  const busiest = ready && result.peakWeekdays.length && result.peakWeekdays.length < 7 ? result.weekdays[result.peakWeekdays[0]!] : null;
  const max = Math.max(0, ...result.weekdays.map(row => row.averageKwh ?? 0));
  const chosen = selectedDay === null ? null : result.weekdays[selectedDay];
  return <>
    <PageCard testID="el-day" icon="clock" title="Døgnet">
      <Value metric={dayValue} tiny />
      <Text style={h.secondary}>{!ready ? 'Vi skal bruge lidt mere historik for at se dit mønster.' : even ? 'Du bruger strøm jævnt over døgnet.' : 'Her bruger du mest strøm. Det, der kan vente, kan du flytte til de billige timer.'}</Text>
      <ElectricityDailyCurve hours={result.hours} onScrubChange={onScrubChange} />
    </PageCard>
    <PageCard testID="el-week" icon="calendar" title="Ugen">
      <Value metric={busiest ? capital(WEEKDAYS[busiest.index]!.toLocaleLowerCase('da-DK')) : ready ? 'Jævnt' : 'Foreløbigt'} tiny />
      <Text style={h.secondary}>{busiest?.averageKwh != null ? `Din travleste dag, i gennemsnit ${number(busiest.averageKwh)}${' '}kWh.` : 'Gennemsnit pr. hel dag. Tryk på en dag.'}</Text>
      <View style={s.days}>{result.weekdays.map(row => {
        const on = selectedDay === row.index, isBusiest = busiest?.index === row.index;
        return <Pressable key={row.index} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${WEEKDAYS[row.index]}: ${row.averageKwh === null ? 'ingen data' : number(row.averageKwh) + ' kWh i gennemsnit'}, ${row.samples} dage`} onPress={() => setSelectedDay(on ? null : row.index)} style={[s.dayRow, on && s.dayRowOn]}>
          <Text style={[s.dayLabel, (on || isBusiest) && s.dayLabelOn]}>{WEEKDAYS[row.index]!.slice(0, 3)}</Text>
          <View style={s.dayTrack}><View style={[s.dayBar, { width: max && row.averageKwh !== null ? `${row.averageKwh / max * 100}%` : '0%', backgroundColor: on || isBusiest ? chartPalette.selectedConsumption : chartPalette.consumption }]} /></View>
          <Text style={s.dayValue}>{row.averageKwh === null ? '–' : number(row.averageKwh)}</Text>
        </Pressable>;
      })}</View>
      {chosen ? <Text accessibilityLiveRegion="polite" style={h.secondary}>{WEEKDAYS[chosen.index]}: {chosen.samples} hele dage i gennemsnittet.</Text> : null}
      <Disclosure title="Om tallene">
        <Text style={h.secondary}>Bygger på {result.completeDays} hele dage fra Eloverblik{result.missingDays + result.incompleteDays ? `. ${result.missingDays + result.incompleteDays} dage mangler og er sprunget over` : ''}. Dansk tid, også ved sommer- og vintertid.</Text>
        {!ready ? <Text style={h.secondary}>Et sikkert mønster kræver mindst 28 hele dage og tre af hver ugedag.</Text> : null}
        {result.loadFailed ? <Text style={h.secondary}>Noget historik kunne ikke hentes. Kun det, der kunne læses, er med.</Text> : null}
        <Pressable accessibilityRole="button" disabled={loading} onPress={refresh} style={h.link}><Text style={h.linkText}>{loading ? `Opdaterer, ${progress} %` : 'Opdater'}</Text></Pressable>
      </Disclosure>
    </PageCard>
  </>;
}

// What the house uses while nobody does anything: fridge, router and standby.
function BaselineCard({ baseline, normalKwh }: { baseline: { watts: number; kwhPerDay: number; status: string; changed: boolean }; normalKwh: number | null }) {
  const share = baselineShare(baseline, normalKwh);
  return <PageCard testID="el-baseline" icon="power" title="Grundforbrug">
    <View style={s.between}><Value metric={`Ca. ${number(roundedWatts(baseline.watts), 0)}`} unit="W" tiny /><Text style={h.secondary}>{number(baseline.kwhPerDay)}{' '}kWh i døgnet</Text></View>
    {share !== null ? <Chip text={`${percent(share)} af en normal dag`} /> : null}
    <Text style={h.secondary}>{baselineTip(share)}{baseline.changed ? ' Niveauet har ændret sig den seneste uge.' : ''}{baseline.status === 'preliminary' ? ' Tallet er foreløbigt.' : ''}</Text>
  </PageCard>;
}

// How much of the use falls in the day's cheapest quarter.
function CheapHoursCard({ share, area }: { share: Share; area: string }) {
  const { result, loading, error, archiveUnavailable } = share;
  const ready = !!result && result.completeDays >= 7;
  if (loading && !result) return <PageCard icon="moon" title="Billige timer"><LoadingState label="Henter forbrug og priser" rows={2} /></PageCard>;
  if (!ready) {
    const days = Math.min(result?.completeDays ?? 0, 7);
    return <PageCard testID="el-cheap" icon="moon" title="Billige timer">
      {error ? <Text accessibilityRole="alert" style={h.secondary}>{error}</Text> : <>
        <View accessible accessibilityLabel={`${days} af 7 dage klar`} style={s.collect}>{Array.from({ length: 7 }, (_, i) => <View key={i} style={[s.collectDot, i < days && s.collectDotOn]} />)}</View>
        <Text style={h.secondary}>{archiveUnavailable ? 'Vi mangler priser til dine målinger.' : `${days} af 7 dage klar. Så viser vi, hvor meget strøm du bruger, når den er billig.`}</Text>
      </>}
    </PageCard>;
  }
  const shares = result.shares;
  if (!shares || result.flatDays === result.completeDays) return <PageCard testID="el-cheap" icon="moon" title="Billige timer"><Text style={h.secondary}>{shares ? 'Prisen var den samme hele døgnet i de målte dage.' : 'Intet målt forbrug i perioden.'}</Text></PageCard>;
  const parts = [['Billige', shares.cheap, chartPalette.selectedCheap], ['Øvrige', shares.other, chartPalette.normal], ['Dyre', shares.expensive, chartPalette.selectedExpensive]] as const;
  return <PageCard testID="el-cheap" icon="moon" title="Billige timer">
    <View style={s.between}><Value metric={`${Math.round(shares.cheap * 100)}`} unit="% af din strøm" tiny /></View>
    <VerdictChip verdict={cheapShareVerdict(shares.cheap)} />
    <View accessible accessibilityLabel={parts.map(([label, value]) => `${label} timer ${Math.round(value * 100)} procent`).join(', ')} style={s.stackBar}>
      {parts.map(([label, value, color]) => value > 0 ? <View key={label} style={{ flex: value, backgroundColor: color }} /> : null)}
    </View>
    <View style={s.legend}>{parts.map(([label, value, color]) => <View key={label} style={s.legendItem}><View style={[s.legendDot, { backgroundColor: color }]} /><Text style={s.legendText}>{label} {percent(value)}</Text></View>)}</View>
    <Text style={h.secondary}>Billige timer er døgnets billigste fjerdedel. Bruger du strøm helt jævnt, lander du på {Math.round(EVEN_CHEAP_SHARE * 100)}{' '}%.</Text>
    <Disclosure title="Sådan regner vi">
      <Text style={h.secondary}>De seneste {result.completeDays} hele dage med både forbrug og priser, i alt {number(result.totalKwh)}{' '}kWh. Spotpris i {area}, uden nettarif, afgifter og abonnement.{result.expectedDays - result.completeDays ? ` ${result.expectedDays - result.completeDays} dage mangler data.` : ''}</Text>
    </Disclosure>
  </PageCard>;
}

const s = StyleSheet.create({
  pageTitle: { fontFamily: 'Nunito_600SemiBold', fontSize: 30, lineHeight: 38, color: colors.ink },
  message: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.ink, marginTop: 6, marginBottom: 24 },
  between: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 },
  funRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fun: { flexShrink: 1, fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted },
  days: { gap: 2, marginTop: 2 },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, borderRadius: 12, paddingHorizontal: 6, marginHorizontal: -6 },
  dayRowOn: { backgroundColor: colors.paper },
  dayLabel: { width: 34, fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted },
  dayLabelOn: { fontFamily: 'Nunito_700Bold', color: colors.ink },
  dayTrack: { flex: 1, height: 10, borderRadius: 5, backgroundColor: colors.paper, overflow: 'hidden' },
  dayBar: { height: '100%', borderRadius: 5 },
  dayValue: { width: 40, textAlign: 'right', fontFamily: 'Nunito_700Bold', fontSize: 14, color: colors.ink, fontVariant: ['tabular-nums'] },
  stackBar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.ink, fontVariant: ['tabular-nums'] },
  collect: { flexDirection: 'row', gap: 8 },
  collectDot: { width: 22, height: 22, borderRadius: 8, backgroundColor: colors.paper },
  collectDotOn: { backgroundColor: colors.primary },
});
