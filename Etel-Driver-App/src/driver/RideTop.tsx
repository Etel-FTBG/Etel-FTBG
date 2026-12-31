import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';

// On the map in a trip: where to go (the blue button opens the map app of the driver), "No internet" (picture ND9) and SOS.
// No place = only SOS. go = the place is known, so a map app can lead there.
export default function RideTop({ top, place, away, go, offline, onMaps, onChoose, onSos, sending }: { top: number; place: string; away: string; go: boolean; offline: boolean; onMaps: () => void; onChoose: () => void; onSos: () => void; sending: boolean }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.wrap, { top }]} pointerEvents="box-none">
      {place ? <View style={[styles.bar, { backgroundColor: p.navy }]}>
        <Ionicons name="navigate-outline" size={28} color={p.goldFill} />
        <Pressable onPress={onChoose} disabled={!go} accessibilityRole="button" accessibilityHint={t('Navigate with')} style={styles.words}>
          <Text style={styles.place} numberOfLines={1}>{place}</Text>
          <Text style={styles.sub} numberOfLines={1}>{go ? [away, t('Change map app')].filter(Boolean).join(' · ') : t('The rider shows the way')}</Text>
        </Pressable>
        {go ? <Pressable onPress={onMaps} accessibilityRole="button" accessibilityLabel={t('Open in Maps')} style={[styles.go, { backgroundColor: p.blue }]}>
          <Ionicons name="arrow-forward" size={24} color="#FFFFFF" style={styles.tilt} />
        </Pressable> : null}
      </View> : null}
      {offline ? (
        <View style={[styles.note, { backgroundColor: p.warnBg, borderColor: p.gold }]} accessibilityRole="alert">
          <Ionicons name="cloud-offline-outline" size={22} color={p.warnText} />
          <View style={styles.flex}>
            <Text style={[styles.noteH, { color: p.text }]}>No internet. Keep driving.</Text>
            <Text style={[styles.noteT, { color: p.text }]}>Your way is saved on this phone. We send it when the internet is back.</Text>
          </View>
        </View>
      ) : null}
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
  flex: { flex: 1 },
  note: { borderRadius: 14, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  noteH: { fontSize: 15, lineHeight: 22, fontFamily: font.bold },
  noteT: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  sos: { alignSelf: 'flex-end', minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#C62832', flexDirection: 'row', alignItems: 'center', gap: 6, elevation: 6 },
  sosT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, color: '#FFFFFF' },
  wait: { opacity: 0.6 },
});
