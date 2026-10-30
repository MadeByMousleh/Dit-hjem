import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';
import { introHouseSvg } from '../../assets/illustrations/intro-house';
import { introHeatSvg, introPowerSvg } from '../../assets/illustrations/intro-energy';

export type IntroArtKind = 'welcome' | 'power' | 'heat' | 'done';

// The website's filled isometric artwork, embedded for offline native rendering.
// Only the containing view animates; reduced motion shows the finished scene.
export function IntroArt({ kind, reduced, size = 220 }: { kind: IntroArtKind; reduced: boolean; size?: number }) {
  const entrance = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { entrance.setValue(1); return; }
    entrance.setValue(0);
    const animation = Animated.timing(entrance, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true, isInteraction: false });
    animation.start(); return () => animation.stop();
  }, [entrance, kind, reduced]);
  const xml = kind === 'power' ? introPowerSvg : kind === 'heat' ? introHeatSvg : introHouseSvg;
  return <View accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ width: size, height: size * 0.8, alignSelf: 'center' }}>
    <Animated.View style={{ flex: 1, opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <SvgXml xml={xml} width="100%" height="100%" />
      {kind === 'done' ? <Svg width={size * 0.21} height={size * 0.21} viewBox="0 0 56 56" style={{ position: 'absolute', right: size * 0.055, bottom: size * 0.055 }}>
        <Circle cx={28} cy={28} r={26} fill="#F1F3EF" />
        <Circle cx={28} cy={28} r={22} fill="#2D6A73" />
        <Path d="m17 28 7 7 15-16" fill="none" stroke="#FFFAED" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      </Svg> : null}
    </Animated.View>
  </View>;
}
