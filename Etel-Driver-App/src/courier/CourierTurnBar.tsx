import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { distText, Guide } from '../driver/navLogic';

// The next turn on our own map, and one button that opens or closes full screen (the same bar as the Driver).
export default function CourierTurnBar({ top, place, guide, full, onFull }: { top: number; place: string; guide: Guide; full: boolean; onFull: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.bar, { top, backgroundColor: p.navy }]}>
      <Ionicons name={guide.icon} size={34} color={p.goldFill} />
      <View style={styles.words}>
        <Text style={styles.next} numberOfLines={2}>{distText(guide.inM) + ' · ' + t(guide.turn || 'Go straight')}</Text>
        <Text style={styles.sub} numberOfLines={1}>{`${guide.leftKm.toFixed(1)} ${t('km')} · ${guide.min} ${t('min')} · ${place}`}</Text>
      </View>
      <Pressable onPress={onFull} accessibilityRole="button" accessibilityLabel={t(full ? 'Close full screen' : 'Full screen')} style={[styles.go, { backgroundColor: p.blue }]}>
        <Ionicons name={full ? 'contract' : 'expand'} size={24} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 68, right: 12, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 10, elevation: 6 },
  words: { flex: 1, justifyContent: 'center' },
  next: { fontSize: 17, lineHeight: 26, fontFamily: font.bold, color: '#FFFFFF' },
  sub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular, color: '#C9D1E3' },
  go: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
