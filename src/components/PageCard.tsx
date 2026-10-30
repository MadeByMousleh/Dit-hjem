import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { AppText as Text } from './AppText';
import { AppIcon, type AppIconName } from './AppIcon';
import { colors } from '../styles/theme';

// The dashboard card shape for detail pages (Varme, Affald): icon chip, a title in plain words, then one answer.
export function PageCard({ icon, title, children, right, style, testID }: { icon: AppIconName; title: string; children: ReactNode; right?: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  return <View testID={testID} style={[pageCardStyles.card, style]}>
    <View style={pageCardStyles.head}>
      <View style={pageCardStyles.iconChip}><AppIcon name={icon} size={17} color={colors.ink} /></View>
      <Text accessibilityRole="header" numberOfLines={1} style={pageCardStyles.title}>{title}</Text>
      {right}
    </View>
    {children}
  </View>;
}

export const pageCardStyles = StyleSheet.create({
  card: { backgroundColor: colors.white, borderRadius: 28, padding: 20, gap: 10, marginBottom: 16 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  iconChip: { width: 32, height: 32, borderRadius: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink },
  secondary: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.muted },
  segments: { flexDirection: 'row', padding: 4, backgroundColor: colors.paper, borderRadius: 16 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44, borderRadius: 12 },
  segmentActive: { backgroundColor: colors.white },
  segmentText: { fontFamily: 'Nunito_700Bold', fontSize: 14, color: colors.muted },
  segmentTextActive: { color: colors.ink },
  periodRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  periodButton: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, minHeight: 44 },
  periodText: { color: colors.ink, fontFamily: 'Nunito_700Bold', fontSize: 15, textTransform: 'capitalize' },
  link: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center' },
  linkText: { fontFamily: 'Nunito_700Bold', fontSize: 14, color: colors.primary },
  tick: { width: 38, textAlign: 'center', fontFamily: 'Nunito_500Medium', fontSize: 11, color: colors.muted, fontVariant: ['tabular-nums'] },
  selectedTick: { color: colors.ink, fontFamily: 'Nunito_700Bold' },
});
