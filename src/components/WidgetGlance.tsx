import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { AppIcon, type AppIconName } from './AppIcon';
import { colors } from '../styles/theme';
import { chartPalette } from '../styles/chartPalette';
import { priceLevel, type PriceLimits } from '../utils/priceLimits';
import { usageToday } from '../utils/usagePeriods';
import { bestWindow, dashboardMessage, partOfDay, priceAdvice } from '../utils/priceAdvice';
export { dashboardMessage };
import type { PricePoint } from '../prices';
import type { ElectricityWidgetId } from '../utils/electricityWidgets';
import { KETTLE_KWH } from '../utils/electricityAdvice';

// Dashboard "glance" widgets: one title, one big value and one picture that explains itself.
type Level = 'low' | 'medium' | 'high';
export type GlanceCard = { metric?: string; unit?: string; value: string; detail: string; support?: string; warning?: string; progress?: number; priceDkk?: number; anchor?: string; prices?: PricePoint[]; now?: number; through?: string; start?: number; limit?: number; predicted?: number; kwh?: number; forecast?: number };
type GlanceData = Partial<Record<ElectricityWidgetId, GlanceCard>>;

const zone = 'Europe/Copenhagen';
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const hourOf = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
const monthName = new Intl.DateTimeFormat('da-DK', { timeZone: zone, month: 'long' });
const number = (n: number, digits = 1) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: digits }).format(n);
const kroner = (n: number) => new Intl.NumberFormat('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
const pad = (hour: number) => String(hour).padStart(2, '0');
const capital = (text: string) => text[0]!.toUpperCase() + text.slice(1);
export const levelWord = { low: 'Billig', medium: 'Normal', high: 'Dyr' } as const;
const levelFill = { low: chartPalette.cheap, medium: chartPalette.normal, high: chartPalette.expensive } as const;
const levelStrong = { low: chartPalette.selectedCheap, medium: chartPalette.selectedNormal, high: chartPalette.selectedExpensive } as const;
// Text versions are darker so they pass 4.5:1 on white and on the light grey chips.
const levelInk = { low: '#1F6B45', medium: '#7A5300', high: '#A1201A' } as const;
// A full electric kettle (1 litre from tap to boil) uses about 0.1 kWh.
const kettleKwh = KETTLE_KWH;

export function todayHours(points: PricePoint[], now: number, limits: PriceLimits) {
  const today = dayKey.format(now), sums = new Map<number, { total: number; count: number }>();
  for (const point of points) {
    if (point.forecast || dayKey.format(point.startsAt) !== today) continue;
    const hour = Number(hourOf.format(point.startsAt)), entry = sums.get(hour) ?? { total: 0, count: 0 };
    entry.total += point.totalOrePerKwh / 100; entry.count += 1; sums.set(hour, entry);
  }
  return [...sums].sort((a, b) => a[0] - b[0]).map(([hour, { total, count }]) => ({ hour, price: total / count, level: priceLevel(total / count, limits) as Level }));
}

function relativeDay(day: string | undefined, now: number) {
  if (!day) return undefined;
  if (day === usageToday(now)) return 'I dag';
  if (day === usageToday(now - 86400000)) return 'I går';
  return undefined;
}

export function glanceTitle(id: ElectricityWidgetId, card: GlanceCard, now: number) {
  if (id === 'price') return 'Lige nu';
  if (id === 'priceChart') return 'Elpris';
  if (id === 'usageChart') return 'Forbrug';
  if (id === 'heatChart') return 'Varme';
  if (id === 'latest') return relativeDay(card.anchor, now) ?? 'Seneste dag';
  if (id === 'month' || id === 'budget') return capital(monthName.format(card.through ? Date.parse(`${card.through}T12:00:00Z`) : now));
  if (id === 'cheapest') return 'Bedste tid';
  return '';
}

export function Value({ metric, unit, tiny }: { metric: string; unit?: string; tiny?: boolean }) {
  return <View style={s.valueRow}>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[s.value, tiny && s.valueTiny]}>{metric}</Text>
    {unit && metric !== '—' ? <Text style={s.unit}>{unit}</Text> : null}
  </View>;
}

export function Chip({ icon, text, tone }: { icon?: AppIconName; text: string; tone?: Level }) {
  return <View style={s.chip}>
    {icon ? <AppIcon name={icon} size={14} color={tone ? levelInk[tone] : colors.ink} /> : tone ? <View style={[s.dot, { backgroundColor: levelStrong[tone] }]} /> : null}
    <Text style={[s.chipText, tone && { color: levelInk[tone] }]}>{text}</Text>
  </View>;
}

function PriceNow({ card, limits }: { card: GlanceCard; limits: PriceLimits }) {
  if (card.priceDkk === undefined) return <Value metric="—" />;
  const level = priceLevel(card.priceDkk, limits) as Level;
  const top = Math.max(limits.expensiveFrom * 1.5, card.priceDkk * 1.1, 0.01);
  const share = (value: number) => Math.min(1, Math.max(0, value / top));
  const cheap = share(limits.cheapBelow), normal = share(limits.expensiveFrom) - cheap;
  return <View style={s.stack}>
    <View style={s.between}><Value metric={kroner(card.priceDkk)} unit="kr/kWh" /><Chip tone={level} text={levelWord[level]} /></View>
    <View accessible accessibilityLabel={`${levelWord[level]} strøm. Skala fra billig til dyr.`} style={s.meter}>
      <View style={s.meterTrack}>
        <View style={{ flex: cheap, backgroundColor: levelFill.low }} />
        <View style={{ flex: normal, backgroundColor: levelFill.medium }} />
        <View style={{ flex: Math.max(0, 1 - cheap - normal), backgroundColor: levelFill.high }} />
      </View>
      <View style={[s.meterMarker, { left: `${share(card.priceDkk) * 100}%` }]} />
    </View>
  </View>;
}

// Price now on top, the whole day below: answers "is it cheap now, and when is it cheaper?".
function DayBars({ card, price, limits }: { card: GlanceCard; price?: GlanceCard; limits: PriceLimits }) {
  const now = card.now ?? Date.now();
  const hours = todayHours(card.prices ?? [], now, limits);
  if (hours.length < 12) return <Text style={s.secondary}>Dagens priser er ikke klar endnu</Text>;
  const currentHour = Number(hourOf.format(now));
  const max = Math.max(...hours.map(item => item.price), 0.01);
  const current = hours.find(item => item.hour === currentHour);
  const nowPrice = price?.priceDkk ?? current?.price;
  const level = nowPrice === undefined ? undefined : priceLevel(nowPrice, limits) as Level;
  return <View style={s.stack}>
    {nowPrice !== undefined && level ? <View style={s.between}><Value metric={kroner(nowPrice)} unit="kr/kWh nu" /><Chip tone={level} text={levelWord[level]} /></View> : null}
    <View accessible accessibilityLabel={`Elpris time for time i dag. Tidligere timer er nedtonet, og den aktuelle time er markeret.`} style={s.bars}>
      {Array.from({ length: 24 }, (_, hour) => {
        const item = hours.find(entry => entry.hour === hour), isNow = hour === currentHour;
        return <View key={hour} style={s.barSlot}>
          {isNow ? <View style={s.nowDot} /> : null}
          <View style={[s.bar, { height: item ? Math.max(6, (item.price / max) * 64) : 4, backgroundColor: item ? (isNow ? levelStrong[item.level] : levelFill[item.level]) : colors.line, opacity: hour < currentHour ? 0.35 : 1 }]} />
        </View>;
      })}
    </View>
    <View style={s.axis}>{['00', '06', '12', '18', '24'].map(label => <Text key={label} style={s.axisLabel}>{label}</Text>)}</View>
  </View>;
}

// What to do: the cheapest three hours ahead, and how much that saves compared with now.
function BestTime({ data, now, limits }: { data: GlanceData; now: number; limits: PriceLimits }) {
  const advice = priceAdvice(data.priceChart?.prices ?? [], now, limits);
  if (!advice) return <Text style={s.secondary}>Afventer kommende priser</Text>;
  const { window, kind } = advice;
  const startHour = Number(hourOf.format(window.start)), endHour = Number(hourOf.format(window.end));
  const value = kind === 'wait' ? `${pad(startHour)}–${pad(endHour)}` : kind === 'now' ? 'Nu' : kind === 'expensive' ? 'Vent' : 'Når det passer';
  const note = kind === 'wait' ? capital(partOfDay(window.start, now))
    : kind === 'now' ? 'Billigere bliver det ikke de næste timer'
    : advice.tomorrowPending ? 'Morgendagens priser kommer omkring kl. 13'
    : kind === 'expensive' ? 'Dyrt resten af de kendte timer' : 'Prisen er jævn de næste timer';
  const fits = kind === 'wait' || kind === 'now';
  return <View style={s.stack}>
    <Value metric={value} />
    <View style={s.inline}>
      <Text style={s.secondary}>{note}</Text>
      {kind === 'wait' ? <Chip icon="trending-up" tone="low" text={`${Math.round(window.saving * 100)} % billigere`} /> : kind === 'expensive' ? <Chip tone="high" text="Dyr nu" /> : null}
    </View>
    {fits ? <View accessible accessibilityLabel="God tid til vask, opvask og opladning af elbil" style={s.uses}>
      <View style={s.useIcons}>{(['washing-machine', 'dishwasher', 'ev-charging'] as const).map(icon => <View key={icon} style={s.useIcon}><AppIcon name={icon} size={16} color={colors.ink} /></View>)}</View>
      <Text style={s.useText}>God tid til vask, opvask og elbil</Text>
    </View> : null}
  </View>;
}

// Yesterday compared with an ordinary day this month, plus a tangible picture of the amount.
function Yesterday({ card, data, tiny }: { card: GlanceCard; data: GlanceData; tiny?: boolean }) {
  const month = data.month ?? data.budget;
  const days = month?.through ? Number(month.through.slice(-2)) : 0;
  const normal = month?.kwh && days ? month.kwh / days : undefined;
  const change = card.kwh !== undefined && normal ? (card.kwh - normal) / normal : undefined;
  const kettles = card.kwh !== undefined ? Math.round(card.kwh / kettleKwh) : undefined;
  return <View style={s.stack}>
    <Value metric={card.metric ?? card.value} unit={card.unit} tiny={tiny} />
    {change !== undefined ? <Chip icon={change > 0.05 ? 'arrow-up-right' : change < -0.05 ? 'arrow-down-right' : undefined} tone={change > 0.05 ? 'high' : change < -0.05 ? 'low' : undefined}
      text={Math.abs(change) <= 0.05 ? 'Som en normal dag' : `${Math.round(Math.abs(change) * 100)} % ${change > 0 ? 'over' : 'under'} normalt`} /> : null}
    {kettles ? <View style={s.funRow}><AppIcon name="kettle" size={16} color={colors.muted} /><Text style={s.fun}>Det samme som at koge {number(kettles, 0)} kander vand</Text></View> : null}
  </View>;
}

function MonthProgress({ card, tiny, now }: { card: GlanceCard; tiny?: boolean; now: number }) {
  const through = card.through ? Number(card.through.slice(-2)) : 0;
  const ref = card.through ? new Date(`${card.through}T12:00:00Z`) : new Date(now);
  const days = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0)).getUTCDate();
  return <View style={s.stack}>
    <Value metric={card.metric ?? card.value} unit={card.unit} tiny={tiny} />
    {card.forecast ? <Chip icon="trending-up" text={`${number(card.forecast, 0)} kWh ved månedsslut`} /> : null}
    {through ? <View accessible accessibilityLabel={`Målt til og med dag ${through} af ${days}`} style={s.between}>
      <View style={s.track}><View style={[s.trackFill, { width: `${(through / days) * 100}%` }]} /></View>
      <Text style={s.trackLabel}>{days - through} dage tilbage</Text>
    </View> : null}
  </View>;
}

// The month in one card: how much is used, how much budget is left, and where it ends.
function MonthBudget({ card, data, tiny }: { card: GlanceCard; data: GlanceData; tiny?: boolean }) {
  const progress = card.progress ?? 0, over = !!card.predicted && !!card.limit && card.predicted > card.limit;
  const size = tiny ? 64 : 88, stroke = 9, radius = (size - stroke) / 2, length = 2 * Math.PI * radius;
  const through = (card.through ?? data.month?.through) ? Number((card.through ?? data.month!.through!).slice(-2)) : 0;
  const ref = new Date(`${card.through ?? data.month?.through ?? usageToday()}T12:00:00Z`);
  const daysLeft = new Date(Date.UTC(ref.getUTCFullYear(), ref.getUTCMonth() + 1, 0)).getUTCDate() - through;
  const left = card.limit && card.metric && card.metric !== '—' ? card.limit - Number(card.metric.replace(/[^\d,]/g, '').replace(',', '.')) : undefined;
  return <View style={s.ringRow}>
    <View accessible accessibilityLabel={`${Math.round(progress * 100)} procent af budgettet brugt`} style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={colors.paper} strokeWidth={stroke} fill="none" />
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={over ? chartPalette.selectedExpensive : colors.primary} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${length * progress} ${length}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </Svg>
      <View style={s.ringCenter}><Text style={s.ringText}>{Math.round(progress * 100)}%</Text></View>
    </View>
    <View style={[s.stack, { flex: 1 }]}>
      <Value metric={card.metric ?? '—'} unit={card.limit ? `af ${number(card.limit, 0)} ${card.unit ?? ''}` : card.unit} tiny />
      {left !== undefined && daysLeft > 0 ? <Text style={s.secondary}>{left > 0 ? `${number(left, 0)} ${card.unit ?? ''} tilbage, ${daysLeft} dage igen` : 'Budgettet er brugt'}</Text> : null}
      {card.predicted ? <Chip icon={over ? 'alert-circle' : 'check'} tone={over ? 'high' : 'low'} text={over ? `Ender over på ${number(card.predicted, 0)} ${card.unit ?? ''}` : `Holder: ender på ${number(card.predicted, 0)} ${card.unit ?? ''}`} /> : null}
    </View>
  </View>;
}

export function GlanceContent({ id, card, data, limits, tiny, now }: { id: ElectricityWidgetId; card: GlanceCard; data: GlanceData; limits: PriceLimits; tiny?: boolean; now: number }) {
  if (id === 'price') return <PriceNow card={card} limits={limits} />;
  if (id === 'priceChart') return <DayBars card={card} price={data.price} limits={limits} />;
  if (id === 'month') return <MonthProgress card={card} tiny={tiny} now={now} />;
  if (id === 'cheapest') return <BestTime data={data} now={now} limits={limits} />;
  if (id === 'budget') return <MonthBudget card={card} data={data} tiny={tiny} />;
  if (id === 'latest') return <Yesterday card={card} data={data} tiny={tiny} />;
  return <Value metric={card.metric ?? card.value} unit={card.unit} tiny={tiny} />;
}

const s = StyleSheet.create({
  stack: { gap: 10 },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 5, flexShrink: 1 },
  value: { fontFamily: 'Nunito_700Bold', fontSize: 34, lineHeight: 40, color: colors.ink, letterSpacing: -0.5, fontVariant: ['tabular-nums'], flexShrink: 1 },
  valueTiny: { fontSize: 28, lineHeight: 34 },
  unit: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted },
  secondary: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.muted },
  funRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fun: { flexShrink: 1,  fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted },
  dot: { width: 8, height: 8, borderRadius: 4 },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.paper, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, flexShrink: 1 },
  chipText: { fontFamily: 'Nunito_700Bold', fontSize: 13, lineHeight: 18, color: colors.ink, flexShrink: 1 },
  meter: { height: 18, justifyContent: 'center' },
  meterTrack: { height: 8, borderRadius: 4, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  meterMarker: { position: 'absolute', width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: colors.white, borderWidth: 4, borderColor: colors.ink },
  bars: { height: 78, flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 4 },
  bar: { width: '100%', borderRadius: 4 },
  nowDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4 },
  axisLabel: { fontFamily: 'Nunito_500Medium', fontSize: 11, lineHeight: 14, color: colors.muted, fontVariant: ['tabular-nums'] },
  inline: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginTop: -4 },
  uses: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  useIcons: { flexDirection: 'row' },
  useIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: colors.paper, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center', marginRight: -6 },
  useText: { flex: 1, marginLeft: 6, fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.ink },
  track: { flex: 1, height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: 'hidden' },
  trackFill: { height: 8, borderRadius: 4, backgroundColor: colors.primary },
  trackLabel: { fontFamily: 'Nunito_700Bold', fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringCenter: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  ringText: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.ink },
});
