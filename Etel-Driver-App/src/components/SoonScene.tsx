import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

// The moving picture of the app's Coming Soon screen: stars that twinkle, the sun rising behind Tabor hill, light on Lake Hawassa.
// Only transforms and opacity move (native driver). With "remove animations" on, the finished picture stands still.
const GOLD = '#F6C22B';
const HILL = '#071634';
const STARS = [[6, 30], [15, 150], [24, 70], [33, 12], [41, 190], [52, 44], [63, 120], [71, 22], [80, 96], [90, 58], [94, 170], [11, 240], [86, 260], [47, 92], [3, 118], [76, 208]];
// left edge and width as a share of the screen, height in points
const HILLS = [[-0.15, 0.55, 40], [0.22, 0.4, 22], [0.48, 0.5, 92], [0.72, 0.5, 52]];
const WAVES = [[150, 0.62], [112, 0.55], [164, 0.47], [88, 0.38], [124, 0.28]];

export function useStill(): boolean {
  const [still, setStill] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => { if (live) setStill(v); }).catch(() => {});
    return () => { live = false; };
  }, []);
  return still;
}

// 0 -> 1 -> 0 for ever.
export function useBreath(ms: number, still: boolean, delay = 0): Animated.Value {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { v.setValue(0); return; }
    const half = { duration: ms / 2, easing: Easing.inOut(Easing.sin), useNativeDriver: true };
    const loop = Animated.sequence([Animated.delay(delay), Animated.loop(Animated.sequence([Animated.timing(v, { ...half, toValue: 1 }), Animated.timing(v, { ...half, toValue: 0 })]))]);
    loop.start();
    return () => loop.stop();
  }, [v, ms, still, delay]);
  return v;
}

// Fades and slides its content up, once, after `delay`.
export function Rise({ delay, still, children }: { delay: number; still: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { v.setValue(1); return; }
    const a = Animated.timing(v, { toValue: 1, duration: 800, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [v, delay, still]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }}>{children}</Animated.View>;
}

export function Stars({ still }: { still: boolean }) {
  const a = useBreath(2600, still);
  const b = useBreath(3400, still, 900);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STARS.map(([x, y], i) => (
        <Animated.View key={i} style={[styles.star, { left: `${x}%`, top: y, width: i % 3 ? 2 : 3, height: i % 3 ? 2 : 3, backgroundColor: i % 4 ? '#FFFFFF' : '#FFE08A', opacity: (i % 2 ? a : b).interpolate({ inputRange: [0, 1], outputRange: [0.9, 0.15] }) }]} />
      ))}
    </View>
  );
}

export function SunAndLake({ still }: { still: boolean }) {
  const { width } = useWindowDimensions();
  const sunrise = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (still) { sunrise.setValue(1); return; }
    const a = Animated.timing(sunrise, { toValue: 1, duration: 6500, delay: 300, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [sunrise, still]);
  const glow = useBreath(4200, still);
  const wave = useBreath(4600, still);
  const wave2 = useBreath(3600, still, 700);

  return (
    <View pointerEvents="none" style={styles.scene}>
      <View style={styles.sky}>
        {[300, 230, 180].map((size, i) => (
          <Animated.View
            key={size}
            style={[styles.round, { width: size, height: size, borderRadius: size / 2, left: (width - size) / 2, bottom: -size / 2 + 20, backgroundColor: GOLD,
              opacity: Animated.multiply(sunrise, glow.interpolate({ inputRange: [0, 1], outputRange: [0.03 + i * 0.012, 0.055 + i * 0.018] })),
              transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.06] }) }] }]}
          />
        ))}
        <Animated.View style={[styles.round, styles.sun, { left: (width - 140) / 2, transform: [{ translateY: sunrise.interpolate({ inputRange: [0, 1], outputRange: [120, 0] }) }] }]}>
          <LinearGradient colors={['#FFE08A', GOLD, '#D99A06']} style={StyleSheet.absoluteFill} />
        </Animated.View>
        {HILLS.map(([left, w, h], i) => (
          <View key={i} style={[styles.hill, { left: left * width, borderLeftWidth: (w * width) / 2, borderRightWidth: (w * width) / 2, borderBottomWidth: h }]} />
        ))}
      </View>
      <View style={styles.shore} />
      <View style={styles.lake}>
        {WAVES.map(([w, o], i) => {
          const v = i % 2 ? wave2 : wave;
          return <Animated.View key={i} style={[styles.wave, { width: w, opacity: Animated.multiply(sunrise, o), transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1.14] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-7, 7] }) }] }]} />;
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  star: { position: 'absolute', borderRadius: 2 },
  scene: { marginHorizontal: -20 },
  sky: { height: 150, overflow: 'hidden' },
  round: { position: 'absolute' },
  sun: { width: 140, height: 140, borderRadius: 70, overflow: 'hidden', bottom: -46 },
  hill: { position: 'absolute', bottom: 0, width: 0, height: 0, borderStyle: 'solid', borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: HILL },
  shore: { height: 2, backgroundColor: 'rgba(246,194,43,0.55)' },
  lake: { height: 64, alignItems: 'center', justifyContent: 'center', gap: 7 },
  wave: { height: 3, borderRadius: 2, backgroundColor: GOLD },
});
