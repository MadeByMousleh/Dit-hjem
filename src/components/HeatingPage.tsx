import {AppText as Text} from './AppText';
import {LoadingState} from './LoadingState';
import {HapticPressable as Pressable} from './HapticPressable';
import { AppIcon } from './AppIcon';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useEforsyning } from '../hooks/useEforsyning';
import { useDashboardViewState } from '../hooks/useDashboardViewState';
import type { HeatReading } from '../services/private-heating';
import { colors } from '../styles/theme';
import { dailyTemperaturePoints, temperatureChartPoints, type TemperaturePeriod } from '../utils/heatingTemperature';
import { estimateHeatingVariableCost } from '../utils/heatingCost';
import { coolingTip, coolingVerdict, energyParts, expectationVerdict, heatMessage, heatOverview, type HeatOverview, type Verdict } from '../utils/heatAdvice';
import { HeatingUsageCard } from './HeatingUsageCard';
import { HeatingConnection } from './HeatingConnection';
import { PageCard, pageCardStyles as h } from './PageCard';
import { Chip, Value } from './WidgetGlance';
import { MessageSkeleton } from './MessageSkeleton';
import { UsageDatePicker } from './UsageDatePicker';
import { useBarScrub } from '../hooks/useBarScrub';
import { tickSelection } from '../utils/barScrub';

const number = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 1 });
const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
const zone = 'Europe/Copenhagen';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const degrees = (value: number | null | undefined) => value == null ? '–' : `${number.format(value)} °C`;
const flowColor = colors.primary;
const returnColor = '#C2410C';
const chartHeight = 136;

function VerdictChip({ verdict }: { verdict: Verdict | null }) {
  if (!verdict) return null;
  return <Chip tone={verdict.tone ?? undefined} icon={verdict.tone === 'high' ? 'arrow-up-right' : verdict.tone === 'low' ? 'arrow-down-right' : 'check'} text={verdict.text} />;
}

function dayTitle(date: string, now = Date.now()) {
  if (date === dayKey.format(now)) return 'I dag';
  if (date === dayKey.format(now - 86400000)) return 'I går';
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', timeZone: 'UTC' });
}

// How is the heating year going: used so far, share of the year's expectation, and the verdict.
function YearCard({ overview }: { overview: HeatOverview }) {
  const used = overview.usedKwh, expectedYear = overview.expectedYearKwh;
  const verdict = overview.change === null ? null : expectationVerdict(1 + overview.change, 1);
  const progress = used !== null && expectedYear ? Math.min(1, used / expectedYear) : null;
  const size = 88, stroke = 9, radius = (size - stroke) / 2, length = 2 * Math.PI * radius;
  const parts = used === null ? null : energyParts(used), total = expectedYear ? energyParts(expectedYear) : null;
  const title = overview.year === dayKey.format(Date.now()).slice(0, 4) ? 'I år' : `Året ${overview.year}`;
  return <PageCard testID="heat-year" icon="calendar" title={title}>
    <View style={s.ringRow}>
      {progress !== null ? <View accessible accessibilityLabel={`${Math.round(progress * 100)} procent af årets forventede varme brugt`} style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.paper} strokeWidth={stroke} fill="none" />
          <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.primary} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${length * progress} ${length}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        </Svg>
        <View style={s.ringCenter}><Text style={s.ringText}>{Math.round(progress * 100)}%</Text></View>
      </View> : null}
      <View style={s.ringText2}>
        {parts ? <Value metric={parts.metric} unit={parts.unit} tiny /> : <Text style={h.secondary}>Afventer målinger</Text>}
        <VerdictChip verdict={verdict} />
        {total ? <Text style={h.secondary}>Af {total.metric}{' '}{total.unit} forventet i år</Text> : null}
      </View>
    </View>
  </PageCard>;
}

// The latest measured day against the supplier's expectation for that same day.
function LatestDayCard({ latest }: { latest: NonNullable<HeatOverview['latest']> }) {
  const parts = energyParts(latest.kwh), cost = estimateHeatingVariableCost(latest.kwh);
  return <PageCard testID="heat-latest" icon="activity" title={dayTitle(latest.date)}>
    <Value metric={parts.metric} unit={parts.unit} tiny />
    <VerdictChip verdict={expectationVerdict(latest.kwh, latest.expectedKwh)} />
    {cost !== null ? <Text style={h.secondary}>Ca. {kr.format(cost)}{' '}kr</Text> : null}
  </PageCard>;
}

// How well the house uses the hot water: the gap between flow in and return out.
function CoolingCard({ cooling }: { cooling: NonNullable<HeatOverview['cooling']> }) {
  // Fixed 20–80 °C scale, so the gap means the same from day to day.
  const at = (value: number) => Math.min(100, Math.max(0, (value - 20) / 60 * 100));
  const share = (value: number) => `${value}%` as `${number}%`;
  const left = at(cooling.returnC), right = at(cooling.flowC);
  return <PageCard testID="heat-cooling" icon="thermometer" title="Afkøling">
    <Value metric={number.format(Math.round(cooling.coolingC))} unit="°C" tiny />
    <VerdictChip verdict={coolingVerdict(cooling)} />
    <View accessible accessibilityLabel={`Vandet kommer ind ved ${Math.round(cooling.flowC)} grader og går retur ved ${Math.round(cooling.returnC)} grader`} style={s.coolingScale}>
      <View style={s.coolingTrack}>
        <View style={[s.coolingFill, { left: share(left), width: share(Math.max(0, right - left)) }]} />
        <View style={[s.coolingDot, { left: share(left), backgroundColor: returnColor }]} />
        <View style={[s.coolingDot, { left: share(right), backgroundColor: flowColor }]} />
      </View>
      <View style={s.coolingLabels}><Text style={s.coolingLabel}>Retur {Math.round(cooling.returnC)}°</Text><Text style={s.coolingLabel}>Ind {Math.round(cooling.flowC)}°</Text></View>
    </View>
    <Text style={h.secondary}>{coolingTip(cooling)}</Text>
  </PageCard>;
}

export function HeatingPage() {
  const heat = useEforsyning();
  const history = useMemo(() => [...heat.histories].sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))[0], [heat.histories]);
  const readings = useMemo(() => {
    const rows = heat.histories.filter(item => item.installation === history?.installation && item.supplier === history?.supplier)
      .sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt)).flatMap(item => item.readings);
    return [...new Map(rows.map(row => [`${row.from}/${row.to}`, row])).values()];
  }, [heat.histories, history]);
  const overview = useMemo(() => heatOverview(history, readings), [history, readings]);
  const message = heatMessage(overview);
  const waiting = !history && !heat.error && (heat.loading || heat.connected === null);

  return <>
    <Text accessibilityRole="header" style={s.pageTitle}>Varme</Text>
    {message ? <Text style={s.message}>{message}</Text>
      : waiting ? <MessageSkeleton label="Henter dit varmeforbrug" />
      : !history && heat.connected === false ? <Text style={s.message}>Forbind din varme, så holder vi øje med forbruget for dig.</Text> : null}
    {overview ? <>
      <YearCard overview={overview} />
      {overview.latest || overview.cooling ? <>
        {overview.latest ? <LatestDayCard latest={overview.latest} /> : null}
        {overview.cooling ? <CoolingCard cooling={overview.cooling} /> : null}
      </> : null}
    </> : waiting ? <View style={h.card}><LoadingState label="Henter dit varmeforbrug" rows={2} /></View> : null}
    {history || waiting ? <HeatingUsageCard heat={heat} /> : null}
    {history ? <HeatingTemperatureChart readings={readings} /> : null}
    {waiting ? null : <HeatingConnection heat={heat} history={history} />}
  </>;
}

export function HeatingTemperatureChart({ readings }: { readings: HeatReading[] }) {
  const { temperaturePeriod: period, setTemperaturePeriod: setPeriod, temperatureDate: date, setTemperatureDate: setDate } = useDashboardViewState();
  const [picker, setPicker] = useState(false);
  const [width, setWidth] = useState(0);
  const [selected, setSelected] = useState('');
  const daily = useMemo(() => dailyTemperaturePoints(readings).filter(point => point.flowC !== null && point.returnC !== null), [readings]);
  const earliest = daily[0]?.date;
  const latest = daily[daily.length - 1]?.date;
  const anchor = date || latest || new Date().toISOString().slice(0, 10);
  const years = useMemo(() => {
    if (!earliest || !latest) return [Number(anchor.slice(0, 4))];
    return Array.from({ length: Number(latest.slice(0, 4)) - Number(earliest.slice(0, 4)) + 1 }, (_, i) => Number(earliest.slice(0, 4)) + i);
  }, [earliest, latest, anchor]);
  const points = useMemo(() => temperatureChartPoints(readings, period, anchor), [readings, period, anchor]);
  const current = selected ? points.find(point => point.date === selected) : [...points].reverse().find(point => point.flowC !== null && point.returnC !== null);
  const values = useMemo(() => points.flatMap(point => [point.flowC, point.returnC]).filter((value): value is number => value !== null), [points]);
  const min = values.length ? Math.max(0, Math.floor((Math.min(...values) - 5) / 10) * 10) : 0;
  const max = values.length ? Math.max(min + 10, Math.ceil((Math.max(...values) + 5) / 10) * 10) : 100;
  const slotWidth = width ? Math.max(1, width) / Math.max(1, points.length) : 24;
  const graphWidth = slotWidth * points.length;
  const labelEvery = Math.max(1, Math.ceil(38 / slotWidth));
  const selectedIndex = points.findIndex(point => point.date === selected);
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;
  const chartScrollRef = useRef<ScrollView>(null);
  const selectPoint = (index: number, initial = false) => {
    const point = points[index];
    if (!point || (!initial && selectedIndexRef.current === index)) return;
    selectedIndexRef.current = index;
    setSelected(point.date);
    tickSelection();
  };
  const chartScrub = useBarScrub({ count: points.length, stride: slotWidth, inset: 0, viewportWidth: width,
    contentWidth: graphWidth, scrollRef: chartScrollRef, onSelect: selectPoint });
  const y = (value: number) => chartHeight - 9 - (value - min) / (max - min) * 110;
  const paths = useMemo(() => {
   const pathFor = (field: 'flowC' | 'returnC') => {
    let connected = false;
    return points.map((point, index) => {
      if (point[field] === null) { connected = false; return ''; }
      const segment = `${connected ? 'L' : 'M'} ${slotWidth * (index + 0.5)} ${y(point[field]!)}`;
      connected = true;
      return segment;
    }).join(' ');
   };
   return {flowC: pathFor('flowC'), returnC: pathFor('returnC')};
  }, [points, slotWidth, min, max]);
  const navigate = (direction: number) => {
    const nextDate = new Date(`${anchor}T12:00:00Z`);
    nextDate.setUTCDate(1);
    if (period === 'month') nextDate.setUTCFullYear(nextDate.getUTCFullYear() + direction);
    else nextDate.setUTCMonth(nextDate.getUTCMonth() + direction);
    setDate(nextDate.toISOString().slice(0, 10));
    setSelected('');
  };
  const previous = period === 'month' ? !!earliest && Number(anchor.slice(0, 4)) > Number(earliest.slice(0, 4))
    : !!earliest && anchor.slice(0, 7) > earliest.slice(0, 7);
  const next = period === 'month' ? !!latest && Number(anchor.slice(0, 4)) < Number(latest.slice(0, 4))
    : !!latest && anchor.slice(0, 7) < latest.slice(0, 7);
  const title = period === 'month' ? anchor.slice(0, 4) : new Date(`${anchor}T12:00:00Z`).toLocaleDateString('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const currentLabel = current ? period === 'month'
    ? new Date(`${current.date}-01T12:00:00Z`).toLocaleDateString('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    : new Date(`${current.date}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;

  return <PageCard testID="heat-temperature" icon="thermometer" title="Temperatur">
    <View style={h.segments}>{(['month', 'day'] as TemperaturePeriod[]).map(mode => <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: period === mode }} onPress={() => { setPeriod(mode); setSelected(''); }} style={[h.segment, period === mode && h.segmentActive]}><Text style={[h.segmentText, period === mode && h.segmentTextActive]}>{mode === 'month' ? 'Måned' : 'Dag'}</Text></Pressable>)}</View>
    <View style={h.periodRow}>
      <Pressable accessibilityRole="button" accessibilityLabel="Forrige periode" disabled={!previous} onPress={() => navigate(-1)} style={[h.arrow, !previous && h.disabled]}><AppIcon name="chevron-left" size={20} color={colors.ink} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Vælg periode" onPress={() => setPicker(true)} style={h.periodButton}><Text style={h.periodText}>{title}</Text><AppIcon name="calendar" size={16} color={colors.primary} /></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Næste periode" disabled={!next} onPress={() => navigate(1)} style={[h.arrow, !next && h.disabled]}><AppIcon name="chevron-right" size={20} color={colors.ink} /></Pressable>
    </View>
    {picker ? <UsageDatePicker aggregation={period === 'month' ? 'Month' : 'Day'} anchor={anchor} years={years} maxDate={latest ?? anchor} onClose={() => setPicker(false)} onSelect={value => { setDate(value); setSelected(''); setPicker(false); }} /> : null}
    <View style={s.summary}>
      <Text style={h.secondary}>{currentLabel ? period === 'month' ? `Gennemsnit for ${currentLabel}` : currentLabel : 'Ingen temperaturmålinger i perioden'}</Text>
      <View style={s.temperatureValues}>
        <View style={s.temperatureMetric}><View style={[s.key, { backgroundColor: flowColor }]} /><Text style={s.temperatureLabel}>Ind</Text><Text style={s.temperatureValue}>{degrees(current?.flowC)}</Text></View>
        <View style={s.temperatureMetric}><View style={[s.key, { backgroundColor: returnColor }]} /><Text style={s.temperatureLabel}>Retur</Text><Text style={s.temperatureValue}>{degrees(current?.returnC)}</Text></View>
      </View>
    </View>
    {values.length ? <View ref={chartScrub.viewportRef} collapsable={false} {...chartScrub.panHandlers} onTouchEnd={chartScrub.end}
        onTouchCancel={chartScrub.end} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <ScrollView ref={chartScrollRef} horizontal scrollEnabled={!chartScrub.isScrubbing} showsHorizontalScrollIndicator={false}
          onScroll={event => chartScrub.setScrollX(event.nativeEvent.contentOffset.x)} scrollEventThrottle={16} contentContainerStyle={s.chart}>
        <View style={{ width: graphWidth, height: 160 }}>
          <Svg width={graphWidth} height={chartHeight} accessible={false}>
            {[0, 0.5, 1].map(level => <Line key={level} x1={0} x2={graphWidth} y1={9 + 110 * level} y2={9 + 110 * level} stroke={colors.line} strokeWidth={1} />)}
            <Path d={paths.flowC} stroke={flowColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            <Path d={paths.returnC} stroke={returnColor} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {selectedIndex >= 0 ? points[selectedIndex]!.flowC !== null ? <Circle cx={slotWidth * (selectedIndex + 0.5)} cy={y(points[selectedIndex]!.flowC!)} r={5} fill={flowColor} stroke={colors.white} strokeWidth={2} /> : null : null}
            {selectedIndex >= 0 ? points[selectedIndex]!.returnC !== null ? <Circle cx={slotWidth * (selectedIndex + 0.5)} cy={y(points[selectedIndex]!.returnC!)} r={5} fill={returnColor} stroke={colors.white} strokeWidth={2} /> : null : null}
          </Svg>
          <View style={s.slotRow}>{points.map((point, index) => {
            const isSelected = point.date === selected;
            const showLabel = isSelected || (index % labelEvery === 0 && (selectedIndex < 0 || Math.abs(index - selectedIndex) >= labelEvery));
            return <Pressable key={point.date} accessibilityRole="button" accessibilityLabel={`${point.date}: fremløb ${degrees(point.flowC)}, retur ${degrees(point.returnC)}`} accessibilityState={{ selected: isSelected }}
              accessibilityHint="Tryk for at vælge. Hold og træk for at følge temperaturerne."
              delayLongPress={25} onLongPress={event => chartScrub.begin(index, event.nativeEvent.pageX)}
              onPress={() => { if (!chartScrub.shouldIgnorePress()) selectPoint(index); }}
              style={[s.slot, { width: slotWidth }]}><Text numberOfLines={1} style={[h.tick, isSelected && h.selectedTick]}>{showLabel ? period === 'month' ? point.date.slice(5) : point.date.slice(8) : ''}</Text></Pressable>;
          })}</View>
        </View>
      </ScrollView></View> : <Text style={h.secondary}>Tryk Opdater nederst for at hente temperaturer.</Text>}
  </PageCard>;
}

const s = StyleSheet.create({
  pageTitle: { fontFamily: 'Nunito_600SemiBold', fontSize: 30, lineHeight: 38, color: colors.ink },
  message: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.ink, marginTop: 6, marginBottom: 24 },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink },
  ringText2: { flex: 1, gap: 10 },
  coolingScale: { gap: 6, paddingTop: 4 },
  coolingTrack: { height: 8, borderRadius: 4, backgroundColor: colors.paper, marginHorizontal: 6 },
  coolingFill: { position: 'absolute', top: 0, height: 8, borderRadius: 4, backgroundColor: colors.primarySoft },
  coolingDot: { position: 'absolute', top: -3, width: 14, height: 14, marginLeft: -7, borderRadius: 7, borderWidth: 2, borderColor: colors.white },
  coolingLabels: { flexDirection: 'row', justifyContent: 'space-between' },
  coolingLabel: { fontFamily: 'Nunito_600SemiBold', fontSize: 12, color: colors.muted, fontVariant: ['tabular-nums'] },
  summary: { gap: 8, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  temperatureValues: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 20, rowGap: 6 },
  temperatureMetric: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  key: { width: 10, height: 10, borderRadius: 5, alignSelf: 'center' },
  temperatureLabel: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted },
  temperatureValue: { fontFamily: 'Nunito_700Bold', fontSize: 28, lineHeight: 34, color: colors.ink, fontVariant: ['tabular-nums'] },
  chart: { alignItems: 'flex-end', paddingTop: 8 },
  slotRow: { flexDirection: 'row', position: 'absolute', top: 0, left: 0 },
  slot: { height: 160, justifyContent: 'flex-end', alignItems: 'center' },
});
