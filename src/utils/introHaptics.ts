import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

// Few, meaningful vibrations: a light tap when moving on, a success when something good happens,
// a warning when an answer is missing. Buttons already give their own small selection tick.
export function introHaptic(kind: 'step' | 'success' | 'warning') {
  if (Platform.OS === 'web') return;
  const feedback = kind === 'step' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    : Haptics.notificationAsync(kind === 'success' ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
  void feedback.catch(() => {});
}
