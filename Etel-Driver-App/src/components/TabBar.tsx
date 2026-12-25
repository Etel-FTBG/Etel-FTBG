import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { tap } from '../utils/haptics';

export type Tab = 'home' | 'help' | 'account';
const TABS: { key: Tab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'home', label: 'Home', icon: 'home-outline' },
  { key: 'help', label: 'Help', icon: 'help-circle-outline' },
  { key: 'account', label: 'Account', icon: 'person-outline' },
];

export default function TabBar({ tab, onTab }: { tab: Tab; onTab: (t: Tab) => void }) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { backgroundColor: p.surface, borderTopColor: p.border, paddingBottom: insets.bottom }]}>
      {TABS.map((t) => {
        const on = t.key === tab;
        const colour = on ? p.goldStrong : p.textMuted;
        return (
          <Pressable key={t.key} style={styles.item} onPress={() => { tap(); onTab(t.key); }} accessibilityRole="tab" accessibilityState={{ selected: on }}>
            {on ? <View style={[styles.mark, { backgroundColor: p.gold }]} /> : null}
            <Ionicons name={t.icon} size={22} color={colour} />
            <Text style={[styles.label, { color: colour, fontFamily: on ? font.bold : font.regular }]}>{t.label}</Text>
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
