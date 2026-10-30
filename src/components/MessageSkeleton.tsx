import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useMotionPreference } from '../hooks/useMotionPreference';

// Grey placeholder lines with a soft pulse, shown where the summary sentence will appear.
export function MessageSkeleton({ label = 'Henter dagens elpriser' }: { label?: string }) {
  const [opacity] = useState(() => new Animated.Value(1)), reduced = useMotionPreference();
  useEffect(() => {
    if (reduced) return;
    const pulse = Animated.loop(Animated.sequence([Animated.timing(opacity, { toValue: 0.5, duration: 850, useNativeDriver: true }), Animated.timing(opacity, { toValue: 1, duration: 850, useNativeDriver: true })]));
    pulse.start(); return () => pulse.stop();
  }, [opacity, reduced]);
  return <Animated.View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={[s.messageSkeleton, { opacity }]}>
    <View style={[s.skeletonLine, { width: '92%' }]} /><View style={[s.skeletonLine, { width: '58%' }]} />
  </Animated.View>;
}

const s = StyleSheet.create({
  messageSkeleton: { gap: 10, marginTop: -4, marginBottom: 28 },
  skeletonLine: { height: 16, borderRadius: 8, backgroundColor: '#E3E3EB' },
});
