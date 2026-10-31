import {AppText as Text} from './AppText';
import {HapticPressable as Pressable} from './HapticPressable';
import { AppIcon } from './AppIcon';
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { colors } from "../styles/theme";
import { useElectricityAgreements } from "../hooks/useElectricityAgreements";
import { UsageDatePicker } from "./UsageDatePicker";
import { usageToday } from "../utils/usagePeriods";
import { PageCard, pageCardStyles as h } from './PageCard';
import { BottomSheet, PrimaryButton, Segmented, kit } from './SettingsKit';
type Draft = { supplierId: string; supplierName: string; priceType: "spot" | "fixed"; markupOre: string; subscription: string; startDate: string; fixedOre: string };
type Agreement = ReturnType<typeof useElectricityAgreements>['records'][number];

const suppliers = [
  ["altid-energi", "Altid Energi"], ["andel-energi", "Andel Energi"], ["aura-energi", "AURA Energi"], ["b-energy", "b.energy"], ["beof", "Bornholms Energi & Forsyning"], ["budget-energi", "Budget Energi"], ["cheap-energy", "Cheap Energy"], ["clever-power", "Clever Power"], ["dansk-energiforsyning", "Dansk Energiforsyning"], ["dcc-energi", "DCC Energi"], ["energi-fyn", "Energi Fyn"], ["energi-viborg", "Energi Viborg"], ["energiselskabet-elg", "Energiselskabet Elg"], ["energix", "EnergiX"], ["energy-nordic", "Energy Nordic"], ["enkel-energi", "Enkel Energi"], ["ewii", "EWII"], ["fair-stroem", "Fair Strøm"], ["forsyning-helsingoer", "Forsyning Helsingør"], ["gasel", "Gasel"], ["gev-elhandel", "GEV Elhandel"], ["goenergi", "go'energi"], ["greenbow", "Greenbow"], ["jysk-energi", "Jysk Energi"], ["kaernfull-energi", "Kärnfull Energi"], ["modstroem", "Modstrøm"], ["nettopower", "NettoPower"], ["nordisk-energi", "Nordisk Energi"], ["norlys", "Norlys"], ["nrgi", "NRGi"], ["ok", "OK Energi"], ["samstroem", "Samstrøm"], ["sef-energi", "SEF Energi"], ["sk-energi", "SK Energi"], ["struer-energi", "Struer Energi"], ["stroemlinet", "Strømlinet"], ["velkommen", "Velkommen"], ["verdo", "Verdo"], ["vestforsyning", "Vestforsyning"], ["vindstoed", "Vindstød"], ["zapp-energy", "Zapp Energy"], ["other", "Andet / Indtast selv"],
] as const;
const number = (value: number) => new Intl.NumberFormat('da-DK', { maximumFractionDigits: 2 }).format(value);
const displayDate = (value: string) => new Intl.DateTimeFormat("da-DK", { day: "numeric", month: "long", year: "numeric" }).format(new Date(value + "T12:00:00"));
// Danish decimal comma in the fields; save() accepts both comma and point.
const field = (value: number | string) => String(value).replace('.', ',');
const draftFrom = (record: Agreement): Draft => ({ supplierId: record.supplier_id, supplierName: record.supplier_name, priceType: record.price_type,
  markupOre: field(record.markup_ore), subscription: field(record.subscription_dkk), fixedOre: record.fixed_ore === null ? "" : field(record.fixed_ore), startDate: record.date_from });

// Din elaftale: what you pay, shown as plain rows. Editing happens in one centred sheet, like Profil.
export function ElectricityPriceCard({ householdId, agreements }: { householdId: string; agreements: ReturnType<typeof useElectricityAgreements> }) {
  const current = agreements.records.find(record => !record.date_to);
  const [open, setOpen] = useState(false);
  const rows = current ? [
    ['Elselskab', current.supplier_name],
    ['Pris', current.price_type === "fixed" ? `Fast, ${number(Number(current.fixed_ore) + Number(current.markup_ore))} øre/kWh` : `Spotpris + ${number(Number(current.markup_ore))} øre/kWh`],
    ['Abonnement', `${number(Number(current.subscription_dkk))} kr/md.`],
    ['Siden', displayDate(current.date_from)],
  ] : [];
  return <PageCard testID="el-agreement" icon="tag" title="Din elaftale" right={current ? <Pressable accessibilityRole="button" accessibilityLabel="Rediger elaftale" onPress={() => setOpen(true)} style={s.edit}><Text style={h.linkText}>Rediger</Text></Pressable> : null}>
    {current ? <View>{rows.map(([label, value], index) => <View key={label} style={[s.row, index > 0 && s.rowLine]}><Text style={s.rowLabel}>{label}</Text><Text style={s.rowValue}>{value}</Text></View>)}</View> : <>
      <Text style={h.secondary}>{agreements.loading ? 'Henter din elaftale…' : 'Skriv dine priser ind, så kan vi regne ud, hvad dit forbrug koster.'}</Text>
      {!agreements.loading ? <PrimaryButton label="Tilføj elaftale" disabled={!householdId || !!agreements.error} onPress={() => setOpen(true)} /> : null}
    </>}
    {agreements.error ? <Text accessibilityRole="alert" style={s.error}>{agreements.error}</Text> : null}
    {open ? <AgreementSheet householdId={householdId} agreements={agreements} current={current} onClose={() => setOpen(false)} /> : null}
  </PageCard>;
}

function AgreementSheet({ householdId, agreements, current, onClose }: { householdId: string; agreements: ReturnType<typeof useElectricityAgreements>; current?: Agreement; onClose: () => void }) {
  const [plan, setPlan] = useState<Draft>(() => current ? draftFrom(current) : { supplierId: "", supplierName: "", priceType: "spot", markupOre: "", subscription: "", startDate: usageToday().slice(0, 7) + "-01", fixedOre: "" });
  const [saving, setSaving] = useState(false), [error, setError] = useState("");
  const [choosing, setChoosing] = useState(false), [query, setQuery] = useState(""), [calendar, setCalendar] = useState(false);
  useEffect(() => { if (current) setPlan(draftFrom(current)); }, [current]);
  const filtered = useMemo(() => suppliers.filter(([, name]) => name.toLowerCase().includes(query.toLowerCase())), [query]);
  const update = (changes: Partial<Draft>) => { setPlan(previous => ({ ...previous, ...changes })); setError(""); };
  async function save() {
    const amount = (text: string) => /^\d+(?:[.,]\d+)?$/.test(text.trim()) ? Number(text.trim().replace(",", ".")) : NaN;
    const markup = plan.priceType === "fixed" ? 0 : amount(plan.markupOre), subscription = amount(plan.subscription), fixed = amount(plan.fixedOre);
    if (!plan.supplierId || !plan.supplierName.trim()) { setError("Vælg dit elselskab."); return; }
    if (![markup, subscription, ...(plan.priceType === "fixed" ? [fixed] : [])].every(value => Number.isFinite(value) && value >= 0 && value <= 1000000)) {
      setError("Skriv priser på 0 eller mere. Skriv 0, hvis du ikke betaler tillæg eller abonnement."); return;
    }
    setSaving(true); setError("");
    try {
      await agreements.save({ supplier_id: plan.supplierId, supplier_name: plan.supplierName.trim(),
        price_type: plan.priceType, fixed_ore: plan.priceType === "fixed" ? fixed : null,
        markup_ore: markup, subscription_dkk: subscription, date_from: plan.startDate });
      onClose();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Aftalen kunne ikke gemmes. Prøv igen."); }
    finally { setSaving(false); }
  }
  const field = (label: string, value: string, change: (value: string) => void, unit: string, hint?: string) => <View style={kit.field}>
    <Text style={kit.label}>{label}</Text>
    <View style={kit.inputBox}><TextInput accessibilityLabel={label} value={value} onChangeText={change} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.muted} style={kit.input} /><Text style={kit.inputUnit}>{unit}</Text></View>
    {hint ? <Text style={kit.hint}>{hint}</Text> : null}
  </View>;
  if (choosing) return <BottomSheet visible icon="search" title="Vælg elselskab" onClose={() => { setChoosing(false); setQuery(""); }}>
    <View style={kit.inputBox}><AppIcon name="search" size={18} color={colors.muted} /><TextInput autoFocus accessibilityLabel="Søg efter elselskab" value={query} onChangeText={setQuery} placeholder="Søg efter selskab" placeholderTextColor={colors.muted} style={kit.input} /></View>
    <View style={s.list}>{filtered.map(([id, name], index) => <Pressable key={id} accessibilityRole="button" accessibilityState={{ selected: plan.supplierId === id }} onPress={() => { update({ supplierId: id, supplierName: id === "other" ? "" : name }); setChoosing(false); setQuery(""); }} style={[s.option, index > 0 && s.rowLine]}>
      <Text style={s.optionText}>{name}</Text>{plan.supplierId === id ? <AppIcon name="check" size={18} color={colors.primary} /> : null}
    </Pressable>)}{!filtered.length ? <Text style={[kit.hint, { padding: 16 }]}>Ingen selskaber passer. Vælg "Andet".</Text> : null}</View>
  </BottomSheet>;
  return <BottomSheet visible icon="tag" title={current ? "Rediger elaftale" : "Tilføj elaftale"} onClose={onClose}>
    <View style={kit.field}>
      <Text style={kit.label}>Elselskab</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Elselskab: ${plan.supplierName || 'ikke valgt'}. Skift`} onPress={() => setChoosing(true)} style={kit.inputBox}><Text style={[kit.input, s.select, !plan.supplierName && plan.supplierId !== 'other' && { color: colors.muted }]}>{plan.supplierId === 'other' ? 'Andet' : plan.supplierName || 'Vælg elselskab'}</Text><AppIcon name="chevron-down" size={18} color={colors.muted} /></Pressable>
      {plan.supplierId === "other" ? <View style={kit.inputBox}><TextInput accessibilityLabel="Elselskabets navn" value={plan.supplierName} onChangeText={value => update({ supplierName: value })} placeholder="Skriv navnet" placeholderTextColor={colors.muted} style={kit.input} /></View> : null}
    </View>
    <View style={kit.field}>
      <Text style={kit.label}>Sådan betaler du</Text>
      <Segmented label="Pristype" value={plan.priceType} options={[{ value: 'spot', label: 'Spotpris' }, { value: 'fixed', label: 'Fast pris' }]} onChange={value => update({ priceType: value })} />
    </View>
    {plan.priceType === "fixed" ? field("Fast pris", plan.fixedOre, value => update({ fixedOre: value }), "øre/kWh") : field("Tillæg", plan.markupOre, value => update({ markupOre: value }), "øre/kWh", "Det, selskabet lægger oven i spotprisen.")}
    {field("Abonnement", plan.subscription, value => update({ subscription: value }), "kr/md.")}
    <View style={kit.field}>
      <Text style={kit.label}>Gælder fra</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Gælder fra ${displayDate(plan.startDate)}. Vælg dato`} onPress={() => setCalendar(true)} style={kit.inputBox}><Text style={[kit.input, s.select]}>{displayDate(plan.startDate)}</Text><AppIcon name="calendar" size={18} color={colors.primary} /></Pressable>
      <Text style={kit.hint}>Priser med moms, uden nettarif og afgifter. Skifter du, gemmer vi den gamle aftale frem til denne dato.</Text>
    </View>
    {error || agreements.error ? <Text accessibilityRole="alert" style={kit.error}>{error || agreements.error}</Text> : null}
    {!householdId ? <Text style={kit.hint}>Log ind på din husstand for at gemme elaftalen.</Text> : null}
    <PrimaryButton label="Gem elaftale" busy={saving} disabled={!householdId || agreements.loading} onPress={() => void save()} />
    {calendar ? <UsageDatePicker aggregation="Hour" anchor={plan.startDate} years={Array.from({ length: Number(usageToday().slice(0, 4)) - 1999 }, (_, i) => 2000 + i)} onClose={() => setCalendar(false)} onSelect={date => { update({ startDate: date }); setCalendar(false); }} /> : null}
  </BottomSheet>;
}

const s = StyleSheet.create({
  edit: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, minHeight: 48, paddingVertical: 8 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rowLabel: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.muted },
  rowValue: { flexShrink: 1, textAlign: 'right', fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 21, color: colors.ink },
  error: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.error },
  select: { textAlignVertical: 'center', paddingVertical: 14 },
  list: { backgroundColor: colors.white, borderRadius: 18, overflow: 'hidden' },
  option: { minHeight: 52, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  optionText: { fontFamily: 'Nunito_600SemiBold', fontSize: 16, color: colors.ink },
});
