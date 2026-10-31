import {AppText as Text} from './AppText';
import {cardStyles} from '../styles/cards';
import {LoadingState} from './LoadingState';
import {HapticPressable as Pressable} from './HapticPressable';
import { PageCard } from './PageCard';
import type { ReactNode } from 'react';
import { StyleSheet, View } from "react-native";
import { useElectricityUsage } from "../hooks/useElectricityUsage";
import type { GridSupplier, PricePoint } from '../prices';
import { colors } from "../styles/theme";

import { ElectricityUsageChart } from "./ElectricityUsageChart";
import { EncryptedEnergyControls } from './EncryptedEnergyControls';

type Props = ReturnType<typeof useElectricityUsage> & { prices: PricePoint[]; gridSupplierName: string; gridSupplier: GridSupplier; widget?: boolean; onScrubChange?: (active: boolean) => void };

export function ElectricityUsageCard(props: Props) {
  const { auth, connected } = props;
  const hasSavedReadings = props.usage?.points.some(point => point.kwh != null) === true;
  const demo = auth.session?.user.app_metadata?.demo_account === true;
  return (
    <Shell widget={props.widget} title={demo ? 'Forbrug (demo)' : 'Forbrug'}>
      {!props.usage && !props.connectionError && !auth.authError && connected === null ? <LoadingState label="Henter dit elforbrug…" variant="chart" compact={props.widget} /> : null}
      {props.connectionError ? <View><Text accessibilityRole="alert" style={styles.error}>{props.connectionError}</Text><Pressable accessibilityRole="button" onPress={() => void props.connectionReady()} style={styles.secondaryButton}><Text style={styles.secondaryText}>Prøv igen</Text></Pressable></View> : null}
      {connected === false && !props.connectionError ? <EncryptedEnergyControls compact onConnected={props.connectionReady} /> : null}
      {connected === true || hasSavedReadings ? <>
        {auth.households.length > 1 ? <View style={styles.households}>{auth.households.map(household => <Pressable key={household.id} accessibilityRole="button" accessibilityState={{ selected: auth.householdId === household.id }} onPress={() => auth.setHouseholdId(household.id)} style={styles.secondaryButton}><Text style={styles.secondaryText}>{auth.householdId === household.id ? '✓ ' : ''}{household.name}</Text></Pressable>)}</View> : null}
        <ElectricityUsageChart {...props} />
      </> : null}
      {auth.authError ? <Text style={styles.error}>{auth.authError}</Text> : null}
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
    </Shell>
  );
}

// On the El page the chart sits in the same card shape as the rest of the page; as a widget it stays bare.
function Shell({ widget, title, children }: { widget?: boolean; title: string; children: ReactNode }) {
  return widget ? <View style={{ padding: 0, backgroundColor: colors.white, borderRadius: 16 }}>{children}</View>
    : <PageCard testID="el-usage" icon="bar-chart-2" title={title}>{children}</PageCard>;
}

const styles = StyleSheet.create({
  card: cardStyles.card,
  heading: { flexDirection: "row", alignItems: "center", gap: 12 }, icon: { width: 42, height: 42, borderRadius: 15, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" }, headingCopy: { flex: 1 },
  title: cardStyles.title, subtitle: {...cardStyles.note,marginTop:4},
  period: { fontFamily: "Nunito_700Bold", fontSize:12, color: colors.muted, letterSpacing: 0.6, marginTop: 18 }, valueRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginTop: 3 }, value: { fontFamily: "Nunito_600SemiBold", fontSize: 36, color: colors.ink }, unit: { fontFamily: "Nunito_700Bold", fontSize: 16, color: colors.primary }, detail: { fontFamily: "Nunito_500Medium", fontSize: 12, color: colors.ink, marginTop: 5 },
  intro: { fontFamily: "Nunito_400Regular", fontSize: 13, lineHeight: 19, color: colors.muted, marginTop: 16 }, input: {fontFamily:'Nunito_500Medium',fontSize:16, minHeight: 46, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1, borderColor: colors.line, color: colors.ink, backgroundColor: colors.paper, marginTop: 14 }, primaryButton: { minHeight: 48, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginTop: 12 }, disabled: { opacity: 0.5 }, primaryText: { fontFamily: "Nunito_700Bold", fontSize: 13, color: colors.white }, link: { alignSelf: "flex-start", marginTop: 14 }, linkText: { fontFamily: "Nunito_700Bold", fontSize: 12, color: colors.primary }, note: { fontFamily: "Nunito_400Regular", fontSize:12, lineHeight:18, color: colors.muted, marginTop: 12 }, actions: { flexDirection: "row", gap: 10, marginTop: 14 }, households: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, secondaryButton: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 16, backgroundColor: colors.primarySoft }, secondaryText: { fontFamily: "Nunito_700Bold", fontSize: 12, color: colors.ink }, error: { fontFamily: "Nunito_500Medium", fontSize: 12, lineHeight:18, color: colors.coral, marginTop: 12 },
});
