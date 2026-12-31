import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';

// On the map while going to pickup: where to go (the blue button opens the map app of the driver) and SOS.
export default function RideTop({ top, place, away, onMaps, onChoose, onSos, sending }: { top: number; place: string; away: string; onMaps: () => void; onChoose: () => void; onSos: () => void; sending: boolean }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.wrap, { top }]} pointerEvents="box-none">
      <View style={[styles.bar, { backgroundColor: p.navy }]}>
        <Ionicons name="navigate-outline" size={28} color={p.goldFill} />
        <Pressable onPress={onChoose} accessibilityRole="button" accessibilityHint={t('Navigate with')} style={styles.words}>
          <Text style={styles.place} numberOfLines={1}>{place}</Text>
          <Text style={styles.sub} numberOfLines={1}>{[away, t('Change map app')].filter(Boolean).join(' · ')}</Text>
        </Pressable>
        <Pressable onPress={onMaps} accessibilityRole="button" accessibilityLabel={t('Open in Maps')} style={[styles.go, { backgroundColor: p.blue }]}>
          <Ionicons name="arrow-forward" size={24} color="#FFFFFF" style={styles.tilt} />
        </Pressable>
      </View>
      <Pressable onPress={onSos} disabled={sending} accessibilityRole="button" accessibilityLabel="SOS" style={[styles.sos, sending && styles.wait]}>
        <Ionicons name="shield-outline" size={18} color="#FFFFFF" />
        <Text style={styles.sosT}>SOS</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, gap: 10 },
  bar: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minHeight: 48, justifyContent: 'center' },
  place: { fontSize: 18, lineHeight: 27, fontFamily: font.bold, color: '#FFFFFF' },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, color: '#C9D1E3' },
  go: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  tilt: { transform: [{ rotate: '-45deg' }] },
  sos: { alignSelf: 'flex-end', minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#C62832', flexDirection: 'row', alignItems: 'center', gap: 6, elevation: 6 },
  sosT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, color: '#FFFFFF' },
  wait: { opacity: 0.6 },
});
