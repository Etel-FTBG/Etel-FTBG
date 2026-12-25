import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { textFor } from '../hub/hubContent';
import { LiveLine } from '../hub/home';

// The navy card with the ONE gold button, and under it the green line when a trip or an order is running.
export default function HomeHero({ canRide, lines, onOpen }: { canRide: boolean; lines: LiveLine[]; onOpen: (appKey: string) => void }) {
  const { p } = useTheme();
  const { lang } = useLanguage();
  return (
    <>
      <View style={[styles.hero, { backgroundColor: p.navy }]}>
        <Image source={require('../../assets/etel-master.png')} style={styles.mark} />
        <Text style={styles.title}>Where are you going?</Text>
        <Text style={styles.sub}>{textFor('tagline', lang) || 'Ride, food and more in Hawassa'}</Text>
        {canRide ? (
          <Pressable onPress={() => onOpen('ride')} style={[styles.btn, { backgroundColor: p.goldFill }]} accessibilityRole="button">
            <Ionicons name="car" size={20} color={p.onGold} />
            <Text style={[styles.btnText, { color: p.onGold }]}>Book a ride</Text>
          </Pressable>
        ) : null}
      </View>
      {lines.map((l) => (
        <Pressable key={l.app} onPress={() => onOpen(l.app)} style={[styles.live, { backgroundColor: p.okBg, borderColor: p.ok }]} accessibilityRole="button">
          <View style={[styles.liveIcon, { backgroundColor: p.ok }]}>
            <Ionicons name={l.app === 'ride' ? 'car' : 'cube'} size={20} color={p.surface} />
          </View>
          <View style={styles.liveWords}>
            <Text style={[styles.liveTitle, { color: p.text }]}>{l.text}</Text>
            <Text style={[styles.liveSub, { color: p.textSecondary }]}>Tap to follow it live</Text>
          </View>
          <Text style={[styles.open, { color: p.ok }]}>Open</Text>
        </Pressable>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 22, padding: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(246,194,43,0.35)', marginBottom: 12 },
  mark: { position: 'absolute', right: -34, top: -26, width: 170, height: 170, opacity: 0.22, resizeMode: 'contain' },
  title: { color: '#FFFFFF', fontSize: 24, lineHeight: 34, maxWidth: 220, fontFamily: font.bold },
  sub: { color: '#C9D0E0', fontSize: 14, lineHeight: 21, maxWidth: 220, marginTop: 4, fontFamily: font.regular },
  btn: { minHeight: 52, borderRadius: 14, marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnText: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  live: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 12, marginBottom: 12 },
  liveIcon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  liveWords: { flex: 1 },
  liveTitle: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  liveSub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  open: { fontSize: 14, fontFamily: font.bold },
});
