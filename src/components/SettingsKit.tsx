import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from './AppText';
import { AppIcon, type AppIconName } from './AppIcon';
import { HapticPressable } from './HapticPressable';
import { colors } from '../styles/theme';

// Settings in the same shape as "Rediger overblik": white lists of rows, one small centred card per row.
// The card is centred, not docked at the bottom, so Android's button bar never covers it.

export function SettingsGroup({ title, children }: { title?: string; children: ReactNode }) {
  return <View style={kit.groupWrap}>
    {title ? <Text accessibilityRole="header" style={kit.groupTitle}>{title}</Text> : null}
    <View style={kit.group}>{children}</View>
  </View>;
}

type RowProps = { icon: AppIconName; title: string; note?: string; noteTone?: 'muted' | 'error' | 'ink'; first?: boolean; onPress?: () => void; right?: ReactNode; danger?: boolean; accessibilityLabel?: string; busy?: boolean };

// A row: icon, title, the current value in plain words, and a chevron or a control on the right.
export function SettingsRow({ icon, title, note, noteTone = 'muted', first = false, onPress, right, danger = false, accessibilityLabel, busy = false }: RowProps) {
  const body = <>
    <View style={[kit.icon, danger && kit.iconDanger]}><AppIcon name={icon} size={18} color={danger ? colors.error : colors.ink} /></View>
    <View style={kit.copy}>
      <Text style={[kit.title, danger && { color: colors.error }]}>{title}</Text>
      {note ? <Text style={[kit.note, noteTone === 'error' && { color: colors.error }, noteTone === 'ink' && { color: colors.ink }]}>{note}</Text> : null}
    </View>
  </>;
  return <View style={[kit.row, !first && kit.rowLine]}>
    {onPress ? <HapticPressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? (note ? `${title}: ${note}` : title)} accessibilityState={{ busy }} disabled={busy} onPress={onPress} style={kit.rowMain}>
      {body}{!right ? <AppIcon name="chevron-right" size={18} color={colors.muted} /> : null}
    </HapticPressable> : <View accessible accessibilityLabel={accessibilityLabel ?? (note ? `${title}: ${note}` : title)} style={kit.rowMain}>{body}</View>}
    {right}
  </View>;
}

export function BottomSheet({ visible, icon, title, onClose, children }: { visible: boolean; icon: AppIconName; title: string; onClose: () => void; children: ReactNode }) {
  return <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={kit.backdrop}>
      <Pressable accessibilityLabel="Luk" style={StyleSheet.absoluteFill} onPress={onClose} />
      <View style={kit.sheet} accessibilityViewIsModal>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={kit.sheetContent}>
          <View style={kit.sheetHead}>
            <View style={[kit.icon, { backgroundColor: colors.white }]}><AppIcon name={icon} size={18} color={colors.ink} /></View>
            <Text accessibilityRole="header" style={kit.sheetTitle}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Luk" onPress={onClose} style={kit.close}><AppIcon name="x" size={20} color={colors.ink} /></Pressable>
          </View>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string }[]; onChange: (value: T) => void; label: string }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={kit.segmented}>
    {options.map(option => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="radio" accessibilityState={{ checked: selected }} onPress={() => onChange(option.value)} style={[kit.segment, selected && kit.segmentOn]}>
        <Text style={[kit.segmentText, selected && kit.segmentTextOn]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function PrimaryButton({ label, onPress, busy = false, disabled = false }: { label: string; onPress: () => void; busy?: boolean; disabled?: boolean }) {
  return <HapticPressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy || disabled }} disabled={busy || disabled} onPress={onPress} style={[kit.primary, (busy || disabled) && { opacity: 0.5 }]}>
    <Text style={kit.primaryText}>{busy ? 'Gemmer…' : label}</Text>
  </HapticPressable>;
}

export const kit = StyleSheet.create({
  groupWrap: { gap: 8, marginBottom: 20 },
  groupTitle: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink, marginLeft: 4 },
  group: { backgroundColor: colors.white, borderRadius: 24, overflow: 'hidden' },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  rowLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  rowMain: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  iconDanger: { backgroundColor: colors.errorSoft },
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: 'Nunito_700Bold', fontSize: 16, lineHeight: 22, color: colors.ink },
  note: { fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 19, color: colors.muted },
  backdrop: { flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 48, backgroundColor: 'rgba(30,47,51,0.45)' },
  sheet: { backgroundColor: colors.paper, borderRadius: 28, maxHeight: '100%', width: '100%', maxWidth: 520, alignSelf: 'center', overflow: 'hidden' },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.line, marginTop: 10 },
  sheetContent: { padding: 20, gap: 18 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetTitle: { flex: 1, fontFamily: 'Nunito_700Bold', fontSize: 20, lineHeight: 26, color: colors.ink },
  close: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  field: { gap: 8 },
  label: { fontFamily: 'Nunito_700Bold', fontSize: 15, lineHeight: 20, color: colors.ink },
  hint: { fontFamily: 'Nunito_500Medium', fontSize: 14, lineHeight: 20, color: colors.muted },
  error: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, lineHeight: 20, color: colors.error },
  inputBox: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderRadius: 16, paddingHorizontal: 16 },
  input: { flex: 1, minWidth: 0, minHeight: 52, fontFamily: 'Nunito_600SemiBold', fontSize: 17, color: colors.ink, padding: 0 },
  bigInput: { fontFamily: 'Nunito_700Bold', fontSize: 22 },
  inputUnit: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.muted },
  segmented: { flexDirection: 'row', backgroundColor: colors.white, borderRadius: 16, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  segmentOn: { backgroundColor: colors.primarySoft },
  segmentText: { fontFamily: 'Nunito_600SemiBold', fontSize: 14, color: colors.muted, textAlign: 'center' },
  segmentTextOn: { fontFamily: 'Nunito_700Bold', color: colors.primary },
  primary: { minHeight: 52, borderRadius: 18, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontFamily: 'Nunito_700Bold', fontSize: 16, color: colors.white },
  quiet: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  quietText: { fontFamily: 'Nunito_600SemiBold', fontSize: 15, color: colors.primary },
});
