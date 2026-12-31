import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { TABS, WebPage } from './homeLogic';

// The five tabs of the Driver, blue = chosen. Home and Money are native; the others still open their page of the web Driver.
export type NativeTab = 'home' | 'money';
export default function DriverTabs({ now, onTab, onPage }: { now: NativeTab; onTab: (tab: NativeTab) => void; onPage: (page: WebPage) => void }) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: p.surface, borderTopColor: p.border, paddingBottom: insets.bottom }]}>
      {TABS.map((t) => {
        const on = t.key === now;
        const colour = on ? p.blueText : p.textMuted;
        return (
          <Pressable key={t.key} style={styles.item} onPress={() => { tap(); if (t.page) onPage(t.page); else onTab(t.key as NativeTab); }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            {on ? <View style={[styles.mark, { backgroundColor: p.blue }]} /> : null}
            <Ionicons name={t.icon as keyof typeof Ionicons.glyphMap} size={22} color={colour} />
            <Text style={[styles.label, { color: colour, fontFamily: on ? font.bold : font.regular }]} numberOfLines={1}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  item: { flex: 1, minHeight: 64, alignItems: 'center', justifyContent: 'center', gap: 2 },
  mark: { position: 'absolute', top: 0, left: '30%', right: '30%', height: 3, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  label: { fontSize: 13, lineHeight: 20 },
});
