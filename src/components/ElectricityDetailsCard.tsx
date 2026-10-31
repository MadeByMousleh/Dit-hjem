import {AppText as Text} from './AppText';
import {Disclosure} from './Disclosure';
import { StyleSheet, View } from 'react-native';
import type { ElectricityMeter } from '../services/energy-vault';
import { colors } from '../styles/theme';
import { PageCard, pageCardStyles as h } from './PageCard';

const readable = (value: string | null | undefined) => {
  const names: Record<string, string> = { PT15M: 'Hver 15. minut', PT1H: 'Hver time', P1M: 'Hver måned', D01: 'Flexafregnet', E01: 'Skabelonafregnet', E02: 'Timeafregnet' };
  return value ? names[value] ?? value : null;
};
const date = (value: string | null | undefined) => value ? new Date(`${value}T12:00:00Z`).toLocaleDateString('da-DK', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : null;

function Rows({ values }: { values: [string, string][] }) {
  return <View>{values.map(([label, value], index) => <View key={label} style={[s.row, index > 0 && s.rowLine]}>
    <Text style={s.label}>{label}</Text><Text selectable style={s.value}>{value}</Text>
  </View>)}</View>;
}

// Måleren: the two facts people look for, the rest folded away.
export function ElectricityDetailsCard({ meters }: { meters: ElectricityMeter[] }) {
  if (!meters.length) return null;
  return <PageCard testID="el-meter" icon="zap" title={meters.length > 1 ? 'Dine målere' : 'Din måler'}>
    {meters.map((meter, index) => {
      const details = meter.details;
      const values = [
        ['Målepunkt', meter.metering_point_id],
        ['Netselskab', details?.gridOperatorName],
        ['Målernummer', details?.meterNumber],
        ['Netområde', details?.gridArea],
        ['Registreret elselskab', details?.balanceSupplierName],
        ['Hos elselskabet siden', date(details?.balanceSupplierStartDate)],
        ['Flyttet ind', date(details?.consumerStartDate)],
        ['Aflæses', readable(details?.meterReadingOccurrence)],
      ].filter((item): item is [string, string] => !!item[1]);
      return <View key={meter.id} style={[s.meter, index > 0 && s.meterLine]}>
        {details?.address ? <Text style={h.secondary}>{details.address}</Text> : null}
        <Rows values={values.slice(0, 2)} />
        {values.length > 2 ? <Disclosure title="Flere oplysninger"><Rows values={values.slice(2)} /></Disclosure> : null}
        {!details ? <Text style={h.secondary}>Resten hentes næste gang appen opdaterer fra Eloverblik.</Text> : null}
      </View>;
    })}
  </PageCard>;
}

const s = StyleSheet.create({
  meter: { gap: 4 },
  meterLine: { paddingTop: 14, marginTop: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 16, minHeight: 48, paddingVertical: 8 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  label: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.muted },
  value: { flexShrink: 1, textAlign: 'right', fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 21, color: colors.ink, fontVariant: ['tabular-nums'] },
});
