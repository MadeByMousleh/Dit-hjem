import { StyleSheet, View } from 'react-native';
import { AppText as Text } from './AppText';
import { HapticPressable as Pressable } from './HapticPressable';
import { AppIcon } from './AppIcon';
import { colors } from '../styles/theme';
import { useDashboardViewState } from '../hooks/useDashboardViewState';

// A fixed, made-up shape: it only hints at what the card will show. No numbers, so nothing looks like real data.
const preview = [0.42, 0.58, 0.5, 0.74, 0.62, 0.9, 0.7, 0.48, 0.66, 0.56, 0.8, 0.52];

// Shown in usage cards until Eloverblik is connected: grey bars where the picture will be, and one way on.
export function ConnectEloverblikPlaceholder({ compact = false }: { compact?: boolean }) {
  const { setActiveTab } = useDashboardViewState();
  return <View style={s.root}>
    <View accessible accessibilityLabel="Her kommer dit elforbrug, når Eloverblik er forbundet" style={[s.bars, compact && s.barsCompact]}>
      {preview.map((height, index) => <View key={index} style={[s.bar, { height: `${height * 100}%` }]} />)}
    </View>
    {!compact ? <Text style={s.text}>Forbind Eloverblik, så viser vi dit forbrug her.</Text> : null}
    <Pressable accessibilityRole="button" accessibilityLabel="Forbind Eloverblik" onPress={() => setActiveTab('electricity')} style={s.button}>
      <AppIcon name="zap" size={16} color={colors.white} />
      <Text numberOfLines={1} style={s.buttonText}>{compact ? 'Forbind' : 'Forbind Eloverblik'}</Text>
    </Pressable>
  </View>;
}

const s = StyleSheet.create({
  root: { gap: 12 },
  bars: { height: 72, flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  barsCompact: { height: 44, gap: 3 },
  bar: { flex: 1, borderRadius: 4, backgroundColor: '#E6E9E4' },
  text: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.muted },
  button: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.primary },
  buttonText: { fontFamily: 'Nunito_700Bold', fontSize: 14, color: colors.white },
});
