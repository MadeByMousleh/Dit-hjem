import {AppText as Text} from './AppText';
import {LoadingState} from './LoadingState';
import { PageCard, pageCardStyles as h } from './PageCard';
import { Chip, Value, type GlanceCard } from './WidgetGlance';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ElectricityAgreement } from '../hooks/useElectricityAgreements';
import { fetchHistoricalPrices, type GridSupplier, type PricePoint } from '../prices';
import type { ElectricityUsage } from '../services/eloverblik';
import { colors } from '../styles/theme';
import { usageToday } from '../utils/usagePeriods';
import { midnight } from '../services/consumption-data.mjs';

type Props = { live?: GlanceCard; now?: number; data: ElectricityUsage | null; currentMonthDays: ElectricityUsage | null; previousMonthDays: ElectricityUsage | null; loading: boolean; error: string; agreements: ElectricityAgreement[]; gridSupplier: GridSupplier };
const number = (value: number, digits = 0) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: digits }).format(value);
const monthFormatter = new Intl.DateTimeFormat('da-DK', { month: 'long', timeZone: 'Europe/Copenhagen' });
const dateFormatter = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Copenhagen' });
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);
const monthName = (at: string) => monthFormatter.format(new Date(at));
const localDate = (at: string) => dateFormatter.format(new Date(at));
const localMonth = (at: string) => localDate(at).slice(0, 7);
const firstOfMonth = (date: string, offset: number) => {
  const value = new Date(`${date.slice(0, 7)}-01T12:00:00Z`);
  value.setUTCMonth(value.getUTCMonth() + offset);
  return value.toISOString().slice(0, 10);
};

export function MonthlyUsageCard({ live, now = Date.now(), data, currentMonthDays, previousMonthDays, loading, error, agreements, gridSupplier }: Props) {
  const currentStart = firstOfMonth(usageToday(), -1);
  const liveStart = firstOfMonth(usageToday(), 0);
  const [snapshot,setSnapshot]=useState<{key:string;prices:PricePoint[]}>({key:'',prices:[]});
  const priceKey=`${gridSupplier.area}:${gridSupplier.id}:${currentStart}`;
  const prices=snapshot.key===priceKey?snapshot.prices:[];
  useEffect(() => {
    let active = true;
    setSnapshot({key:priceKey,prices:[]});
    void fetchHistoricalPrices(gridSupplier.area, gridSupplier.id, midnight(currentStart), midnight(firstOfMonth(currentStart, 1)))
      .then(result => { if (active) setSnapshot({key:priceKey,prices:result}); }).catch(() => {});
    return () => { active = false; };
  }, [currentStart, gridSupplier.area, gridSupplier.id]);

  const current = data?.points.find(point => localMonth(point.at) === currentStart.slice(0, 7));
  const currentKwh = current?.kwh;
  const usable = currentKwh !== null && currentKwh !== undefined && !current?.incomplete && data?.meterCount;
  const comparison = useMemo(() => {
    if (!currentMonthDays?.meterCount || !previousMonthDays?.meterCount) return null;
    const live = new Map(currentMonthDays.points.map(point => [localDate(point.at), point]));
    const prior = new Map(previousMonthDays.points.map(point => [localDate(point.at), point]));
    const lastCompleteDay = Math.min(Number(usageToday().slice(-2)) - 1, (Date.parse(`${liveStart}T12:00:00Z`) - Date.parse(`${currentStart}T12:00:00Z`)) / 86400000);
    let days = 0, liveKwh = 0, priorKwh = 0;
    for (let day = 1; day <= lastCompleteDay; day++) {
      const suffix = String(day).padStart(2, '0');
      const thisDay = live.get(`${liveStart.slice(0, 7)}-${suffix}`);
      const lastMonthDay = prior.get(`${currentStart.slice(0, 7)}-${suffix}`);
      if (!thisDay || !lastMonthDay || thisDay.kwh === null || lastMonthDay.kwh === null || thisDay.incomplete || lastMonthDay.incomplete) break;
      days++; liveKwh += thisDay.kwh; priorKwh += lastMonthDay.kwh;
    }
    return days ? { days, difference: liveKwh - priorKwh, percentage: priorKwh ? (liveKwh - priorKwh) / priorKwh * 100 : liveKwh === 0 ? 0 : null } : null;
  }, [currentMonthDays, previousMonthDays, currentStart, liveStart]);
  const percentage = comparison?.percentage ?? null;
  // Group public prices once, independently of arriving household readings.
  const priceDays = useMemo(() => {
    const start = Date.parse(midnight(currentStart));
    const end = Date.parse(midnight(firstOfMonth(currentStart, 1)));
    const grouped = new Map<string, { count: number; total: number; grid: number }>();
    for (const price of prices) {
      const at = price.startsAt.getTime();
      if (at < start || at >= end) continue;
      const date = dateFormatter.format(price.startsAt);
      const day = grouped.get(date) ?? { count: 0, total: 0, grid: 0 };
      day.count++; day.total += price.totalOrePerKwh; day.grid += price.gridAndTaxOrePerKwh;
      grouped.set(date, day);
    }
    return grouped;
  }, [prices, currentStart]);
  const estimate = useMemo(() => {
    if (!usable || !priceDays.size) return null;
    const days = (Date.parse(`${firstOfMonth(currentStart, 1)}T12:00:00Z`) - Date.parse(`${currentStart}T12:00:00Z`)) / 86400000;
    const priceCount = [...priceDays.values()].reduce((sum, day) => sum + day.count, 0);
    if (priceCount < (days * 24 - 1) * 0.95) return null;
    const dayReadings = new Map(previousMonthDays?.points.map(point => [localDate(point.at), point]) ?? []);
    const allDaysComplete = Array.from({ length: days }, (_, index) => {
      const date = new Date(Date.parse(`${currentStart}T12:00:00Z`) + index * 86400000).toISOString().slice(0, 10);
      const point = dayReadings.get(date);
      return !!point && point.kwh !== null && !point.incomplete;
    }).every(Boolean);
    const orderedAgreements = [...agreements].sort((a, b) => b.date_from.localeCompare(a.date_from));
    const latest = orderedAgreements.find(item => !item.date_to) ?? orderedAgreements[0];
    let total = 0;
    for (let index = 0; index < days; index++) {
      const date = new Date(Date.parse(`${currentStart}T12:00:00Z`) + index * 86400000).toISOString().slice(0, 10);
      const agreement = orderedAgreements.find(item => item.date_from <= date && (!item.date_to || date < item.date_to)) ?? latest;
      if (!agreement) return null;
      const dailyPrices = priceDays.get(date);
      if (!dailyPrices || dailyPrices.count < 20) return null;
      const orePerKwh = agreement.price_type === 'fixed'
        ? dailyPrices.grid / dailyPrices.count + Number(agreement.fixed_ore) + Number(agreement.markup_ore)
        : dailyPrices.total / dailyPrices.count + Number(agreement.markup_ore);
      const subscription = Number(agreement.subscription_dkk);
      if (!Number.isFinite(orePerKwh) || !Number.isFinite(subscription)) return null;
      const kwh = allDaysComplete ? dayReadings.get(date)!.kwh! : currentKwh! / days;
      total += kwh * orePerKwh / 100 + subscription / days;
    }
    return total;
  }, [usable, currentKwh, currentStart, agreements, priceDays, previousMonthDays]);

  // The current month first: used so far, against the same days last month, and where it ends.
  const liveDays = live?.through ? Number(live.through.slice(-2)) : 0;
  const ref = live?.through ? new Date(`${live.through}T12:00:00Z`) : new Date(now);
  const monthDays = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0)).getUTCDate();
  const lastName = monthName(`${currentStart}T12:00:00Z`);
  const verdict = percentage === null ? null : Math.abs(percentage) <= 5 ? { text: `Som i ${lastName}`, tone: undefined, icon: 'check' as const }
    : { text: `${Math.round(Math.abs(percentage))} % ${percentage > 0 ? 'over' : 'under'} ${lastName}`, tone: percentage > 0 ? 'high' as const : 'low' as const, icon: percentage > 0 ? 'arrow-up-right' as const : 'arrow-down-right' as const };
  const lastMonth = usable ? <Text style={h.secondary}>{capital(lastName)}: {number(currentKwh!, 0)}{' '}kWh{estimate === null ? '' : `, ca. ${number(estimate)} kr`}</Text> : null;
  if (live?.kwh !== undefined && liveDays) return <PageCard testID="el-month" icon="calendar" title={capital(monthName(`${live.through}T12:00:00Z`))}>
    <Value metric={live.metric ?? number(live.kwh, 1)} unit="kWh" tiny />
    {verdict ? <Chip icon={verdict.icon} tone={verdict.tone} text={verdict.text} /> : null}
    <View accessible accessibilityLabel={`Målt til og med dag ${liveDays} af ${monthDays}`} style={s.between}>
      <View style={s.track}><View style={[s.trackFill, { width: `${liveDays / monthDays * 100}%` }]} /></View>
      <Text style={s.trackLabel}>{monthDays - liveDays} dage tilbage</Text>
    </View>
    {live.forecast ? <Text style={h.secondary}>Fortsætter du sådan, ender du på ca. {number(live.forecast, 0)}{' '}kWh.</Text> : live.warning ? <Text style={h.secondary}>Nogle dage mangler endnu fra Eloverblik.</Text> : null}
    {lastMonth ? <View style={s.divider}>{lastMonth}</View> : null}
  </PageCard>;
  // Nothing to say yet: no card, rather than an empty one.
  if (!usable && !loading && !error) return null;
  return <PageCard testID="el-month" icon="calendar" title={capital(lastName)}>
    {usable ? <>
      <Value metric={number(currentKwh!, 1)} unit="kWh" tiny />
      {estimate !== null ? <Text style={h.secondary}>Ca. {number(estimate)}{' '}kr med din elaftale</Text> : null}
    </> : loading ? <LoadingState label="Henter månedens forbrug" rows={2} />
      : <Text style={h.secondary}>Månedens målinger er ikke komplette endnu.</Text>}
    {error && !usable ? <Text style={s.error}>{error}</Text> : null}
  </PageCard>;
}

const s = StyleSheet.create({
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  trackLabel: { fontFamily: 'Nunito_700Bold', fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  divider: { paddingTop: 12, marginTop: 2, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  error: { fontFamily: 'Nunito_600SemiBold', color: colors.error, fontSize: 14, lineHeight: 20 },
});
