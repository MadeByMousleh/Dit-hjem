import {AppText as Text} from './AppText';
import {LoadingState} from './LoadingState';
import {HapticPressable as Pressable} from './HapticPressable';
import { AppIcon } from './AppIcon';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Rect } from 'react-native-svg';
import { useEforsyning } from '../hooks/useEforsyning';
import { useDashboardViewState } from '../hooks/useDashboardViewState';
import { colors } from '../styles/theme';
import { chartPalette } from '../styles/chartPalette';
import { dailyHeatPoints, heatChartPoints, type HeatPeriod } from '../utils/heatingChart';
import { estimateHeatingVariableCost } from '../utils/heatingCost';
import { energyParts, energyText, expectationVerdict } from '../utils/heatAdvice';
import { UsageDatePicker } from './UsageDatePicker';
import { useBarScrub } from '../hooks/useBarScrub';
import { tickSelection } from '../utils/barScrub';
import { PageCard, pageCardStyles as h } from './PageCard';
import { HeatingLoginForm } from './HeatingConnection';
import { Chip, Value } from './WidgetGlance';

const modes: [HeatPeriod, string][] = [['year', 'År'], ['month', 'Måned'], ['day', 'Dag']];
const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
// Chart points are in GJ; everything the user reads is in kWh or MWh, like the bill.
const toKwh = (gj: number | null) => gj === null ? null : gj / 0.0036;
const expectedColor = colors.ink;
const chartHeight = 142;
const barScale = 130;

export function HeatingUsageCard({ heat, widget = false, onScrubChange }: { heat: ReturnType<typeof useEforsyning>; widget?: boolean; onScrubChange?: (active: boolean) => void }) {
  const { heatPeriod: period, setHeatPeriod: setPeriod, heatDate: date, setHeatDate: setDate } = useDashboardViewState();
  const [selected, setSelected] = useState('');
  const [width, setWidth] = useState(0);
  const [picker, setPicker] = useState(false);
  const history = useMemo(() => [...heat.histories].sort((a, b) => b.fetchedAt.localeCompare(a.fetchedAt))[0], [heat.histories]);
  const readings = useMemo(() => heat.histories.filter(item => item.installation === history?.installation && item.supplier === history?.supplier)
    .sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt)).flatMap(item => item.readings), [heat.histories, history]);
  const merged = useMemo(() => [...new Map(readings.map(row => [`${row.from}/${row.to}`, row])).values()], [readings]);
  const daily = useMemo(() => dailyHeatPoints(merged), [merged]);
  const measuredDays = useMemo(() => daily.filter(point => point.actual !== null), [daily]);
  const earliest = measuredDays[0]?.date ?? daily[0]?.date;
  const latest = measuredDays[measuredDays.length - 1]?.date ?? daily[daily.length - 1]?.date;
  const anchor = date || latest || new Date().toISOString().slice(0, 10);
  const years = useMemo(() => {
    if (!earliest || !latest) return [Number(anchor.slice(0, 4))];
    return Array.from({ length: Number(latest.slice(0, 4)) - Number(earliest.slice(0, 4)) + 1 }, (_, index) => Number(earliest.slice(0, 4)) + index);
  }, [earliest, latest, anchor]);
  const points = useMemo(() => heatChartPoints(merged, period, anchor), [merged, period, anchor]);
  const chosen = points.find(point => point.date === selected);
  const measured = points.filter(point => point.actual !== null);
  const total = toKwh(chosen ? chosen.actual : measured.length ? measured.reduce((sum, point) => sum + point.actual!, 0) : null);
  const expected = toKwh(chosen ? chosen.expected : measured.length && measured.every(point => point.expected !== null) ? measured.reduce((sum, point) => sum + point.expected!, 0) : null);
  const verdict = expectationVerdict(total, expected);
  const cost = estimateHeatingVariableCost(total);
  const max = useMemo(() => Math.max(0.001, ...points.flatMap(point => [point.actual ?? 0, point.expected ?? 0])), [points]);
  const slotWidth = width ? Math.max(1, width) / Math.max(1, points.length) : 21;
  const chartWidth = slotWidth * points.length;
  const barWidth = Math.max(2, Math.min(28, slotWidth - 3));
  const selectedIndex = points.findIndex(point => point.date === selected);
  const selectedIndexRef = useRef(selectedIndex);
  selectedIndexRef.current = selectedIndex;
  const chartScrollRef = useRef<ScrollView>(null);
  const selectBar = (index: number, initial = false) => {
    const point = points[index];
    if (!point || (!initial && selectedIndexRef.current === index)) return;
    selectedIndexRef.current = index;
    setSelected(point.date);
    tickSelection();
  };
  const barScrub = useBarScrub({ count: points.length, stride: slotWidth, inset: 0, viewportWidth: width,
    contentWidth: chartWidth, scrollRef: chartScrollRef, onSelect: selectBar, onScrubChange });
  const labelEvery = Math.max(1, Math.ceil(38 / slotWidth));
  const y = (value: number) => chartHeight - value / max * barScale;
  const path = useMemo(() => {
   let connected = false;
   return points.map((point, index) => {
    if (point.expected === null) { connected = false; return ''; }
    const segment = `${connected ? 'L' : 'M'} ${slotWidth * (index + 0.5)} ${y(point.expected)}`;
    connected = true;
    return segment;
   }).join(' ');
  }, [points, slotWidth, max]);
  const moveDate = (direction: number) => {
    const current = new Date(`${anchor}T12:00:00Z`);
    current.setUTCDate(1);
    if (period === 'month') current.setUTCFullYear(current.getUTCFullYear() + direction);
    else current.setUTCMonth(current.getUTCMonth() + direction);
    setDate(current.toISOString().slice(0, 10));
    setSelected('');
  };
  const previous = period === 'month' ? !!earliest && Number(anchor.slice(0, 4)) - 1 >= Number(earliest.slice(0, 4))
    : period === 'day' && !!earliest && anchor.slice(0, 7) > earliest.slice(0, 7);
  const next = period === 'month' ? !!latest && Number(anchor.slice(0, 4)) + 1 <= Number(latest.slice(0, 4))
    : period === 'day' && !!latest && anchor.slice(0, 7) < latest.slice(0, 7);
  const title = period === 'year' ? 'Alle år' : period === 'month' ? anchor.slice(0, 4) : new Date(`${anchor}T12:00:00Z`).toLocaleDateString('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const selectedLabel = selected ? period === 'year' ? selected : period === 'month' ? new Date(`${selected}-01T12:00:00Z`).toLocaleDateString('da-DK', { month: 'long', year: 'numeric', timeZone: 'UTC' }) : new Date(`${selected}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', timeZone: 'UTC' }) : null;
  const parts = total === null ? null : energyParts(total);
  const waiting = !history && !heat.error && (heat.loading || heat.connected === null);

  const body = <>
    {waiting ? <LoadingState label="Henter dit varmeforbrug" variant="chart" compact={widget}/> : null}
    {!history && !waiting && widget ? (heat.connected === false ? <HeatingLoginForm heat={heat} /> : <Text style={h.secondary}>{heat.error || 'Ingen varmemålinger endnu.'}</Text>) : null}
    {history ? <>
      <View style={h.segments}>{modes.map(([mode, name]) => <Pressable key={mode} accessibilityRole="button" accessibilityState={{ selected: period === mode }} onPress={() => { setPeriod(mode); setSelected(''); }} style={[h.segment, period === mode && h.segmentActive]}><Text style={[h.segmentText, period === mode && h.segmentTextActive]}>{name}</Text></Pressable>)}</View>
      <View style={h.periodRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Forrige periode" disabled={!previous} onPress={() => moveDate(-1)} style={[h.arrow, !previous && h.disabled]}><AppIcon name="chevron-left" size={20} color={colors.ink} /></Pressable>
        {period === 'year' ? <Text style={h.periodText}>{title}</Text> : <Pressable accessibilityRole="button" accessibilityLabel="Vælg periode" onPress={() => setPicker(true)} style={h.periodButton}><Text style={h.periodText}>{title}</Text><AppIcon name="calendar" size={16} color={colors.primary} /></Pressable>}
        <Pressable accessibilityRole="button" accessibilityLabel="Næste periode" disabled={!next} onPress={() => moveDate(1)} style={[h.arrow, !next && h.disabled]}><AppIcon name="chevron-right" size={20} color={colors.ink} /></Pressable>
      </View>
      {picker && period !== 'year' ? <UsageDatePicker aggregation={period === 'month' ? 'Month' : 'Day'} anchor={anchor} years={years} maxDate={latest ?? anchor} onClose={() => setPicker(false)} onSelect={value => { setPicker(false); setDate(value); setSelected(''); }} /> : null}

      <View style={s.summary}>
        <Text style={h.secondary}>{selectedLabel ? selectedLabel[0]!.toUpperCase() + selectedLabel.slice(1) : 'Hele perioden'}</Text>
        <View style={s.valueLine}>{parts ? <Value metric={parts.metric} unit={parts.unit} /> : <Text style={s.empty}>Afventer målinger</Text>}{verdict ? <Chip tone={verdict.tone ?? undefined} icon={verdict.tone === 'high' ? 'arrow-up-right' : verdict.tone === 'low' ? 'arrow-down-right' : 'check'} text={verdict.text} /> : null}</View>
        {cost !== null ? <Text style={h.secondary}>Ca. {kr.format(cost)}{' '}kr i varmepris</Text> : null}
      </View>

      <View ref={barScrub.viewportRef} collapsable={false} {...barScrub.panHandlers} onTouchEnd={barScrub.end}
        onTouchCancel={barScrub.end} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
        <ScrollView ref={chartScrollRef} horizontal scrollEnabled={!barScrub.isScrubbing} showsHorizontalScrollIndicator={false}
          onScroll={event => barScrub.setScrollX(event.nativeEvent.contentOffset.x)} scrollEventThrottle={16} contentContainerStyle={s.chart}>
        <View style={{ width: chartWidth, height: 166 }}>
          <Svg width={chartWidth} height={chartHeight} accessible={false}>
            <Line x1={0} x2={chartWidth} y1={chartHeight} y2={chartHeight} stroke={colors.line} />
            {points.map((point, index) => point.actual === null
              ? <Rect key={point.date} x={slotWidth * (index + 0.5) - barWidth / 2} y={chartHeight - 3} width={barWidth} height={3} rx={1.5} fill={colors.line} />
              : <Rect key={point.date} x={slotWidth * (index + 0.5) - barWidth / 2} y={point.actual > 0 ? y(point.actual) : chartHeight} width={barWidth} height={point.actual > 0 ? chartHeight - y(point.actual) : 0} rx={4} fill={point.date === selected ? chartPalette.selectedConsumption : chartPalette.consumption} opacity={selected && point.date !== selected ? 0.55 : 1} />)}
            <Path d={path} stroke={expectedColor} strokeWidth={2} strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.7} />
          </Svg>
          <View style={s.slotRow}>{points.map((point, index) => {
            const selectedPoint = point.date === selected;
            const showLabel = selectedPoint || (index % labelEvery === 0 && (selectedIndex < 0 || Math.abs(index - selectedIndex) >= labelEvery));
            return <Pressable key={point.date} accessibilityRole="button" accessibilityLabel={`${point.date}: brugt ${energyText(toKwh(point.actual))}, forventet ${energyText(toKwh(point.expected))}`} accessibilityState={{ selected: selectedPoint }}
              accessibilityHint="Hold og træk for at vælge andre søjler"
              delayLongPress={25} onLongPress={event => barScrub.begin(index, event.nativeEvent.pageX)}
              onPress={() => { if (!barScrub.shouldIgnorePress()) { if (selectedPoint) setSelected(''); else selectBar(index); } }}
              style={[s.slot, { width: slotWidth }]}><Text numberOfLines={1} style={[h.tick, s.tick, selectedPoint && h.selectedTick]}>{showLabel ? period === 'year' ? point.date : period === 'month' ? point.date.slice(5, 7) : point.date.slice(8) : ''}</Text></Pressable>;
          })}</View>
        </View>
      </ScrollView></View>
      <View style={s.legend}>
        <View accessible accessibilityLabel="Søjlerne viser dit forbrug. Den stiplede linje viser det forventede forbrug." style={s.legendKeys}>
          <View style={s.legendItem}><View style={s.actualKey} /><Text style={s.legendText}>Brugt</Text></View>
          <View style={s.legendItem}><View style={s.expectedKey} /><Text style={s.legendText}>Forventet</Text></View>
        </View>
        {chosen ? <Pressable accessibilityRole="button" onPress={() => setSelected('')} style={s.showAll}><Text style={h.linkText}>Vis hele perioden</Text></Pressable> : null}
      </View>
    </> : null}
  </>;

  if (widget) return <View style={{ padding: 8, backgroundColor: colors.white, borderRadius: 16, gap: 10 }}>{body}</View>;
  return <PageCard testID="heat-usage" icon="bar-chart-2" title="Forbrug">{body}</PageCard>;
}

const s = StyleSheet.create({
  summary: { gap: 4, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  valueLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  empty: { fontFamily: 'Nunito_700Bold', fontSize: 20, lineHeight: 40, color: colors.muted },
  chart: { alignItems: 'flex-end', paddingTop: 8 },
  slotRow: { flexDirection: 'row', position: 'absolute', top: 0, left: 0 },
  slot: { height: 166, justifyContent: 'flex-end', alignItems: 'center' },
  tick: { marginTop: 7 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  legendKeys: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  legendText: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.muted },
  actualKey: { width: 12, height: 12, borderRadius: 3, backgroundColor: chartPalette.consumption },
  expectedKey: { width: 16, borderTopWidth: 2, borderStyle: 'dashed', borderColor: expectedColor },
  showAll: { minHeight: 44, justifyContent: 'center' },
});
