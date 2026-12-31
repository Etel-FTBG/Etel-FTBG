import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { areaLevel, BusyArea } from './homeLogic';
import { MAP_APPS, MapApp } from './rideLogic';

// The two windows of the native Home that open from below: the menu and the list of busy areas.
function Window({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.back}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('Close')} />
        <View style={[styles.sheet, { backgroundColor: p.surface, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={[styles.grab, { backgroundColor: p.border }]} />
          <View style={styles.head}>
            <Text style={[styles.title, { color: p.text }]} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} style={styles.x} accessibilityRole="button" accessibilityLabel={t('Close')}>
              <Ionicons name="close" size={24} color={p.text} />
            </Pressable>
          </View>
          <ScrollView>{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}

export interface MenuItem { icon: keyof typeof Ionicons.glyphMap; label: string; onPress: () => void }

export function DriverMenu({ items, onClose }: { items: MenuItem[]; onClose: () => void }) {
  const { p } = useTheme();
  return (
    <Window title="Menu" onClose={onClose}>
      {items.map((m) => (
        <Pressable key={m.label} onPress={() => { onClose(); m.onPress(); }} accessibilityRole="button" style={[styles.row, { borderTopColor: p.border }]}>
          <Ionicons name={m.icon} size={22} color={p.textSecondary} />
          <Text style={[styles.label, { color: p.text }]}>{m.label}</Text>
          <Ionicons name="chevron-forward" size={18} color={p.textMuted} />
        </Pressable>
      ))}
    </Window>
  );
}

export function BusyAreas({ areas, surge, onShow, onClose }: { areas: BusyArea[]; surge: number | null; onShow: (a: BusyArea) => void; onClose: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <Window title="Busy areas" onClose={onClose}>
      <Text style={[styles.sub, { color: p.textSecondary }]}>Where riders asked for rides in the last 45 minutes.</Text>
      {surge ? <Text style={[styles.sub, styles.peak, { color: p.warnText, backgroundColor: p.warnBg }]}>{t('Peak time. Prices now:') + ' x' + surge}</Text> : null}
      {areas.length === 0 ? <Text style={[styles.sub, styles.none, { color: p.text }]}>No busy areas right now. Look again in a few minutes.</Text> : null}
      {areas.map((a, i) => (
        <Pressable key={i} onPress={() => { onClose(); onShow(a); }} accessibilityRole="button" style={[styles.row, { borderTopColor: p.border }]}>
          <Ionicons name="flame-outline" size={22} color={a.level === 'high' ? p.warnText : p.textMuted} />
          <View style={styles.flex}>
            <Text style={[styles.label, { color: p.text }]}>{a.area || areaLevel(a.level)}</Text>
            <Text style={[styles.sub, { color: p.textSecondary }]}>
              {[a.area ? t(areaLevel(a.level)) : '', `${Number(a.requests) || 0} ${t('requests')}`, typeof a.distance_km === 'number' ? `${a.distance_km} ${t('km')}` : ''].filter(Boolean).join(' · ')}
            </Text>
          </View>
          <Text style={[styles.show, { color: p.blueText }]}>Show on map</Text>
        </Pressable>
      ))}
    </Window>
  );
}

// "Navigate with": the map app of the driver (the web Driver asks the same).
export function MapChoice({ now, onPick, onClose }: { now: string; onPick: (app: MapApp, always: boolean) => void; onClose: () => void }) {
  const { p } = useTheme();
  const [always, setAlways] = useState(true);
  return (
    <Window title="Navigate with" onClose={onClose}>
      {MAP_APPS.map((a) => (
        <Pressable key={a.id} onPress={() => { onClose(); onPick(a.id, always); }} accessibilityRole="button" accessibilityState={{ selected: a.id === now }} style={[styles.row, { borderTopColor: p.border }]}>
          <Ionicons name="map-outline" size={22} color={a.id === now ? p.blueText : p.textSecondary} />
          <Text style={[styles.label, { color: a.id === now ? p.blueText : p.text }]}>{a.name}</Text>
          <Ionicons name={a.id === now ? 'checkmark' : 'chevron-forward'} size={18} color={a.id === now ? p.blueText : p.textMuted} />
        </Pressable>
      ))}
      <Pressable onPress={() => setAlways(!always)} accessibilityRole="checkbox" accessibilityState={{ checked: always }} style={[styles.row, { borderTopColor: p.border }]}>
        <Ionicons name={always ? 'checkbox' : 'square-outline'} size={24} color={always ? p.blueText : p.textMuted} />
        <Text style={[styles.label, { color: p.text }]}>Always use this app</Text>
      </Pressable>
    </Window>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(6,18,48,0.45)' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 18, paddingTop: 10, maxHeight: '80%' },
  grab: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 20, lineHeight: 30, fontFamily: font.bold },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  row: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 14, borderTopWidth: 1, paddingVertical: 8 },
  flex: { flex: 1 },
  label: { flex: 1, fontSize: 16, lineHeight: 24, fontFamily: font.regular },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, marginBottom: 6 },
  peak: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, overflow: 'hidden' },
  none: { paddingVertical: 14 },
  show: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
});
