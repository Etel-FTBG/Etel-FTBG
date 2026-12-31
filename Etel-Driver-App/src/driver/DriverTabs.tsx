import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { NativeTab, TABS, WebPage } from './homeLogic';

// The five tabs of the Driver, blue = chosen. Profile still opens its page of the web Driver. offers = the number on the Offers tab.
export default function DriverTabs({ now, offers, onTab, onPage }: { now: NativeTab; offers: string; onTab: (tab: NativeTab) => void; onPage: (page: WebPage) => void }) {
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
            <View>
              <Ionicons name={t.icon as keyof typeof Ionicons.glyphMap} size={22} color={colour} />
              {t.key === 'offers' && offers ? <Text style={[styles.count, { color: p.onGold, backgroundColor: p.goldFill }]}>{offers}</Text> : null}
            </View>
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
  count: { position: 'absolute', top: -8, left: 14, minWidth: 20, borderRadius: 10, paddingHorizontal: 4, overflow: 'hidden', textAlign: 'center', fontSize: 13, lineHeight: 20, fontFamily: font.bold },
  label: { fontSize: 13, lineHeight: 20 },
});
