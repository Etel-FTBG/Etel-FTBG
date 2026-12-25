import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useTheme } from '../theme/ThemeContext';

// Whether the splash is still on screen, so the status bar can stay light over the navy.
let splashOn = true;
const listeners = new Set<() => void>();
function subscribe(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export function useSplashOn(): boolean {
  return useSyncExternalStore(subscribe, () => splashOn);
}

// A short opening on navy: the master logo inside a thin gold ring, then the screen fades into the hub.
export default function IntroSplash() {
  const { p } = useTheme();
  const [done, setDone] = useState(false);
  const logo = useRef(new Animated.Value(0)).current;
  const out = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(logo, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(() => {
      Animated.timing(out, { toValue: 0, duration: 380, useNativeDriver: true }).start(() => {
        setDone(true);
        splashOn = false;
        listeners.forEach((l) => l());
      });
    }, 1500);
    return () => clearTimeout(t);
  }, [logo, out]);

  if (done) return null;
  const rise = logo.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] });
  return (
    <Animated.View style={[styles.root, { backgroundColor: p.navy, opacity: out }]} pointerEvents="auto">
      <StatusBar style="light" />
      <Animated.View style={[styles.ring, { borderColor: p.goldFill, opacity: logo, transform: [{ scale: rise }] }]}>
        <Animated.Image source={require('../../assets/etel-master.png')} style={styles.logo} />
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, zIndex: 1000, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 200, height: 200, borderRadius: 100, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 168, height: 168, resizeMode: 'contain' },
});
