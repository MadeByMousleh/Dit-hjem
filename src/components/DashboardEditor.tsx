import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { AppText as Text } from './AppText';
import { AppIcon, type AppIconName } from './AppIcon';
import { colors } from '../styles/theme';
import { chartPalette } from '../styles/chartPalette';
import { defaultPriceLimits, parsePriceLimit, validPriceLimits } from '../utils/priceLimits';
import { defaultWidgetAppearance, fixedSizeWidget, widgetBackgrounds, widgetSize, type WidgetAppearance } from '../utils/widgetAppearance';
import { electricityWidgetIds, type ElectricityWidgetId } from '../utils/electricityWidgets';
import type { useElectricityWidgets } from '../hooks/useElectricityWidgets';
import { useFeatureFlags } from '../hooks/useFeatureFlags';

// Edit mode for the dashboard: one plain list, one sheet per card with only the choices that card has.
const cards: Record<ElectricityWidgetId, { name: string; icon: AppIconName; about: string }> = {
  priceChart: { name: 'Elpris', icon: 'bar-chart-2', about: 'Prisen nu og time for time, også i morgen' },
  cheapest: { name: 'Bedste tid', icon: 'moon', about: 'Hvornår strømmen er billigst at bruge' },
  latest: { name: 'Seneste dag', icon: 'activity', about: 'Gårsdagens forbrug mod en normal dag' },
  budget: { name: 'Budget', icon: 'trending-up', about: 'Månedens forbrug mod dit budget' },
  month: { name: 'Måned', icon: 'calendar', about: 'Månedens forbrug indtil nu' },
  price: { name: 'Elpris nu', icon: 'zap', about: 'Kun prisen lige nu' },
  usageChart: { name: 'Forbrug', icon: 'bar-chart-2', about: 'Graf over dag, måned og år' },
  heatChart: { name: 'Varme', icon: 'thermometer', about: 'Dit varmeforbrug' },
};
const coveredBy: Partial<Record<ElectricityWidgetId, ElectricityWidgetId>> = { price: 'priceChart', month: 'budget' };
const priceCards: ElectricityWidgetId[] = ['priceChart', 'price', 'cheapest'];
const kr = (n: number) => String(n).replace('.', ',');

type Preferences = ReturnType<typeof useElectricityWidgets>;

function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={s.segmented}>
    {options.map(option => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => onChange(option.value)} style={[s.segment, selected && s.segmentOn]}>
        <Text style={[s.segmentText, selected && s.segmentTextOn]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

// The three price zones drawn to scale, so the two numbers explain themselves.
function LimitScale({ cheap, expensive }: { cheap: number; expensive: number }) {
  const top = Math.max(expensive * 1.5, 0.5), a = Math.max(0, cheap / top), b = Math.max(0, (expensive - cheap) / top);
  return <View accessible accessibilityLabel={`Billig under ${kr(cheap)} kroner, dyr fra ${kr(expensive)} kroner`} style={s.scale}>
    <View style={s.scaleBar}>
      <View style={{ flex: a, backgroundColor: chartPalette.cheap }} />
      <View style={{ flex: b, backgroundColor: chartPalette.normal }} />
      <View style={{ flex: Math.max(0, 1 - a - b), backgroundColor: chartPalette.expensive }} />
    </View>
    <View style={s.scaleLabels}>
      <Text style={[s.scaleWord, { flex: a || 1 }]}>Billig</Text>
      <Text style={[s.scaleWord, { flex: b || 1, textAlign: 'center' }]}>Normal</Text>
      <Text style={[s.scaleWord, { flex: Math.max(0.2, 1 - a - b), textAlign: 'right' }]}>Dyr</Text>
    </View>
  </View>;
}

function CardSheet({ id, preferences, onClose }: { id: ElectricityWidgetId; preferences: Preferences; onClose: () => void }) {
  const stored = preferences.appearances?.[id] ?? defaultWidgetAppearance;
  const limits = validPriceLimits(stored.priceLimits) ? stored.priceLimits : defaultPriceLimits;
  const [draft, setDraft] = useState<WidgetAppearance>(stored);
  const [cheap, setCheap] = useState(kr(limits.cheapBelow)), [expensive, setExpensive] = useState(kr(limits.expensiveFrom));
  const [error, setError] = useState('');
  const price = priceCards.includes(id), sizable = !fixedSizeWidget(id) && !['usageChart', 'heatChart'].includes(id);
  const parsed = { cheapBelow: parsePriceLimit(cheap), expensiveFrom: parsePriceLimit(expensive) };
  const limitsValid = validPriceLimits(parsed);
  const save = async () => {
    setError('');
    if (price && !limitsValid) { setError('Prisen for dyr strøm skal være højere end for billig strøm.'); return; }
    const next: WidgetAppearance = { ...draft, ...(price ? { priceLimits: parsed, background: 'default' as const, text: 'auto' as const } : {}) };
    if (await preferences.customize(id, next)) onClose(); else setError('Det kunne ikke gemmes. Prøv igen.');
  };
  const reset = async () => { if (await preferences.customize(id, null)) onClose(); else setError('Det kunne ikke nulstilles. Prøv igen.'); };
  return <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={s.backdrop}>
      <Pressable accessibilityLabel="Luk" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={s.sheet} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.sheetContent}>
          <View style={s.sheetHead}>
            <View style={[s.icon, { backgroundColor: colors.white }]}><AppIcon name={cards[id].icon} size={18} color={colors.ink} /></View>
            <Text accessibilityRole="header" style={s.sheetTitle}>{cards[id].name}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Luk" onPress={onClose} style={s.close}><AppIcon name="x" size={20} color={colors.ink} /></Pressable>
          </View>

          {sizable ? <View style={s.field}>
            <Text style={s.label}>Størrelse</Text>
            <Segmented label="Størrelse" value={widgetSize(draft) === 'tiny' ? 'tiny' : 'normal'} onChange={size => setDraft({ ...draft, size, columns: undefined, rows: undefined })}
              options={[{ value: 'normal', label: 'Hel bredde' }, { value: 'tiny', label: 'Halv bredde' }]} />
          </View> : null}

          {price ? <>
            <View style={s.field}>
              <Text style={s.label}>Vis prisen</Text>
              <Segmented label="Vis prisen" value={draft.priceMode ?? 'total'} onChange={priceMode => setDraft({ ...draft, priceMode })}
                options={[{ value: 'total', label: 'Det du betaler' }, { value: 'spot', label: 'Kun spotpris' }]} />
            </View>
            <View style={s.field}>
              <Text style={s.label}>Hvornår er strøm billig og dyr?</Text>
              <View style={s.limits}>
                <View style={s.limit}><Text style={s.limitWord}>Billig under</Text>
                  <View style={s.inputRow}><TextInput accessibilityLabel="Billig under, kroner per kilowatttime" value={cheap} onChangeText={setCheap} keyboardType="decimal-pad" style={s.input} /><Text style={s.inputUnit}>kr</Text></View></View>
                <View style={s.limit}><Text style={s.limitWord}>Dyr fra</Text>
                  <View style={s.inputRow}><TextInput accessibilityLabel="Dyr fra, kroner per kilowatttime" value={expensive} onChangeText={setExpensive} keyboardType="decimal-pad" style={s.input} /><Text style={s.inputUnit}>kr</Text></View></View>
              </View>
              {limitsValid ? <LimitScale cheap={parsed.cheapBelow} expensive={parsed.expensiveFrom} /> : null}
            </View>
          </> : <View style={s.field}>
            <Text style={s.label}>Farve</Text>
            <View style={s.swatches}>{widgetBackgrounds.filter(b => b.id !== 'navy' && b.id !== 'charcoal').map(b => {
              const selected = draft.background === b.id;
              return <Pressable key={b.id} accessibilityRole="radio" accessibilityLabel={b.label} accessibilityState={{ checked: selected }} onPress={() => setDraft({ ...draft, background: b.id, text: 'auto' })} style={[s.swatch, { backgroundColor: b.color }, selected && s.swatchOn]}>
                {selected ? <AppIcon name="check" size={18} color={colors.ink} /> : null}
              </Pressable>;
            })}</View>
          </View>}

          {!sizable && !price ? <Text style={s.hint}>Dette kort har ingen andre valg.</Text> : null}
          {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
          <Pressable accessibilityRole="button" disabled={preferences.saving} onPress={() => void save()} style={({ pressed }) => [s.primary, pressed && { backgroundColor: colors.primaryPressed }]}>
            <Text style={s.primaryText}>{preferences.saving ? 'Gemmer…' : 'Gem'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={preferences.saving} onPress={() => void reset()} style={s.quiet}><Text style={s.quietText}>Nulstil kortet</Text></Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function DashboardEditor({ preferences }: { preferences: Preferences }) {
  const [open, setOpen] = useState<ElectricityWidgetId | null>(null);
  const { hiddenWidgets } = useFeatureFlags();
  const pinned = preferences.pins.dashboard.filter(id => !hiddenWidgets.includes(id));
  const available = electricityWidgetIds.filter(id => !preferences.pins.dashboard.includes(id) && !hiddenWidgets.includes(id));
  const disabled = !preferences.ready || preferences.saving;
  const move = (index: number, step: -1 | 1) => {
    const order = [...pinned], target = index + step;
    if (target < 0 || target >= order.length) return;
    [order[index], order[target]] = [order[target]!, order[index]!];
    // Hidden cards keep their place at the end, so the saved order stays complete.
    void preferences.reorder('dashboard', [...order, ...preferences.pins.dashboard.filter(id => hiddenWidgets.includes(id))]);
  };
  return <View style={s.editor}>
    {preferences.error ? <Text accessibilityRole="alert" style={s.error}>{preferences.error}</Text> : null}
    <View style={s.group}>
      {pinned.map((id, index) => {
        const cover = coveredBy[id];
        const included = cover && pinned.includes(cover);
        return <View key={id} style={[s.row, index > 0 && s.rowLine]}>
          <Pressable accessibilityRole="button" accessibilityLabel={`Fjern ${cards[id].name}`} disabled={disabled} onPress={() => void preferences.toggle('dashboard', id)} style={s.remove}>
            <View style={s.removeDot}><AppIcon name="minus" size={14} color={colors.white} /></View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={`Indstillinger for ${cards[id].name}`} disabled={disabled} onPress={() => setOpen(id)} style={s.rowMain}>
            <View style={s.icon}><AppIcon name={cards[id].icon} size={18} color={colors.ink} /></View>
            <View style={s.grow}>
              <Text style={s.rowTitle}>{cards[id].name}</Text>
              {included ? <Text style={s.rowNote}>Skjult, indgår i {cards[cover!].name}</Text> : null}
            </View>
          </Pressable>
          <View style={s.order}>
            <Pressable accessibilityRole="button" accessibilityLabel={`Flyt ${cards[id].name} op`} disabled={disabled || index === 0} onPress={() => move(index, -1)} style={[s.arrow, index === 0 && s.arrowOff]}><AppIcon name="chevron-up" size={18} color={colors.ink} /></Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Flyt ${cards[id].name} ned`} disabled={disabled || index === pinned.length - 1} onPress={() => move(index, 1)} style={[s.arrow, index === pinned.length - 1 && s.arrowOff]}><AppIcon name="chevron-down" size={18} color={colors.ink} /></Pressable>
          </View>
        </View>;
      })}
      {!pinned.length ? <Text style={[s.hint, { padding: 20 }]}>Dit overblik er tomt. Tilføj et kort nedenfor.</Text> : null}
    </View>

    {available.length ? <>
      <Text accessibilityRole="header" style={s.section}>Tilføj kort</Text>
      <View style={s.group}>
        {available.map((id, index) => <Pressable key={id} accessibilityRole="button" accessibilityLabel={`Tilføj ${cards[id].name}`} disabled={disabled} onPress={() => void preferences.toggle('dashboard', id)} style={({ pressed }) => [s.row, index > 0 && s.rowLine, pressed && { opacity: 0.7 }]}>
          <View style={s.addDot}><AppIcon name="plus" size={14} color={colors.white} /></View>
          <View style={s.icon}><AppIcon name={cards[id].icon} size={18} color={colors.ink} /></View>
          <View style={s.grow}><Text style={s.rowTitle}>{cards[id].name}</Text><Text style={s.rowNote}>{cards[id].about}</Text></View>
        </Pressable>)}
      </View>
    </> : null}

    {open ? <CardSheet key={open} id={open} preferences={preferences} onClose={() => setOpen(null)} /> : null}
  </View>;
}

const s = StyleSheet.create({
  editor: { gap: 12 },
  grow: { flex: 1, minWidth: 0 },
  group: { backgroundColor: colors.white, borderRadius: 24, overflow: 'hidden' },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rowMain: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowTitle: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink },
  rowNote: { fontFamily: 'Nunito_500Medium', fontSize: 13, lineHeight: 18, color: colors.muted },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  removeDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.error, alignItems: 'center', justifyContent: 'center' },
  addDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', marginHorizontal: 10 },
  order: { flexDirection: 'row' },
  arrow: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.25 },
  section: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink, marginTop: 16, marginLeft: 4 },
  hint: { fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted },
  error: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.error },
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 48, backgroundColor: 'rgba(30,47,51,0.45)' },
  sheet: { backgroundColor: colors.paper, borderRadius: 28, maxHeight: '100%', width: '100%', maxWidth: 520, alignSelf: 'center', overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, marginTop: 10 },
  sheetContent: { padding: 20, gap: 20 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { flex: 1, fontFamily: 'Nunito_700Bold', fontSize: 20, lineHeight: 26, color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 10 },
  label: { fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 20, color: colors.ink },
  segmented: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: 16, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  segmentOn: { backgroundColor: colors.primarySoft },
  segmentText: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted, textAlign: 'center' },
  segmentTextOn: { fontFamily: 'Nunito_700Bold', color: colors.primary },
  limits: { flexDirection: 'row', gap: 10 },
  limit: { flex: 1, backgroundColor: colors.white, borderRadius: 16, padding: 12, gap: 4 },
  limitWord: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.muted },
  inputRow: { flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  input: { flex: 1, minHeight: 40, fontFamily: 'Nunito_700Bold', fontSize: 22, color: colors.ink, padding: 0 },
  inputUnit: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted },
  scale: { gap: 6 },
  scaleBar: { height: 10, borderRadius: 5, overflow: 'hidden', flexDirection: 'row', gap: 2 },
  scaleLabels: { flexDirection: 'row' },
  scaleWord: { fontFamily: 'Nunito_600SemiBold', fontSize: 13, color: colors.muted },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  swatchOn: { borderWidth: 2, borderColor: colors.primary },
  primary: { minHeight: 52, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.white },
  quiet: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  quietText: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.primary },
});
