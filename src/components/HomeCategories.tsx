import {AppText as Text} from './AppText';
import {isPausedHomeTab} from '../utils/pausedHomeFeatures';
import {useFeatureFlags} from '../hooks/useFeatureFlags';
import { SettingsGroup, SettingsRow } from './SettingsKit';
import { StyleSheet, View } from 'react-native';
import type { DashboardTab } from '../hooks/useDashboardViewState';
import { colors } from '../styles/theme';

const categories = [
  { page: 'property', title: 'Boligen', description: 'Huset, taget og grunden', icon: 'home', tint: colors.primarySoft },
  { page: 'electricity', title: 'El', description: 'Forbrug, mønstre og elaftale', icon: 'zap', tint: colors.primarySoft },
  { page: 'utilities', title: 'Varme', description: 'Forbrug og temperatur', icon: 'thermometer', tint: colors.primarySoft },
  { page: 'car', title: 'Bil', description: 'Batteri og opladning', icon: 'truck', tint: colors.primarySoft },
  { page: 'appliances', title: 'Apparater', description: 'Hvornår de er billigst at bruge', icon: 'sliders', tint: colors.primarySoft },
  { page: 'waste', title: 'Affald', description: 'Hvornår skraldet bliver hentet', icon: 'trash-2', tint: colors.primarySoft },
  {page:'family',title:'Familie',description:'Medlemmer og invitationer',icon:'user',tint:colors.primarySoft},
] as const;

// One white list, the same shape as Profil and "Rediger overblik".
export function HomeCategories({ onSelect }: { onSelect: (page: DashboardTab) => void }) {
  const flags = useFeatureFlags();
  const shown = categories.filter(category => !isPausedHomeTab(category.page) && (category.page !== 'utilities' || flags.heating));
  return <View style={s.content}>
    <Text accessibilityRole="header" style={s.title}>Mit hjem</Text>
    <Text style={s.subtitle}>Alt om dit hjem, samlet ét sted.</Text>
    <SettingsGroup>{shown.map((category, index) => <SettingsRow key={category.page} first={index === 0} icon={category.icon} title={category.title} note={category.description} accessibilityLabel={`Åbn ${category.title}. ${category.description}`} onPress={() => onSelect(category.page)} />)}</SettingsGroup>
  </View>;
}

const s = StyleSheet.create({
  content: { paddingBottom: 20, paddingTop: 8 },
  title: { fontFamily: 'Nunito_600SemiBold', fontSize: 30, lineHeight: 38, color: colors.ink },
  subtitle: { fontFamily: 'Nunito_600SemiBold', fontSize: 17, lineHeight: 24, color: colors.ink, marginTop: 6, marginBottom: 24 },
});
