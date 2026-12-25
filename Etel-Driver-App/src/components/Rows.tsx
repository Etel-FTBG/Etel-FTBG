// The building blocks of Account, Help, Devices and Support: a header with back, a small label, a card and its rows.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';

type Icon = keyof typeof Ionicons.glyphMap;

export function ScreenHeader({ title, sub, onBack }: { title: string; sub?: string; onBack?: () => void }) {
  const { p } = useTheme();
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable onPress={onBack} style={[styles.back, { backgroundColor: p.surface, borderColor: p.border }]} accessibilityRole="button" accessibilityLabel="Back">
          <Ionicons name="arrow-back" size={20} color={p.text} />
        </Pressable>
      ) : null}
      <View style={styles.headerWords}>
        <Text style={[styles.title, { color: p.text }]}>{title}</Text>
        {sub ? <Text style={[styles.sub, { color: p.textSecondary }]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

export function Label({ children }: { children: string }) {
  const { p } = useTheme();
  return <Text style={[styles.label, { color: p.textSecondary }]}>{children}</Text>;
}

export function Card({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      {rows.map((r, i) => (
        <View key={i} style={i > 0 ? { borderTopWidth: 1, borderTopColor: p.border } : undefined}>{r}</View>
      ))}
    </View>
  );
}

interface RowProps {
  icon: Icon;
  title: string;
  sub?: string;
  value?: string;
  right?: React.ReactNode; // a switch or a button; without it a tappable row shows an arrow
  onPress?: () => void;
  checked?: boolean;       // set for on / off rows
}

export function Row({ icon, title, sub, value, right, onPress, checked }: RowProps) {
  const { p } = useTheme();
  const body = (
    <View style={styles.row}>
      <View style={[styles.icon, { backgroundColor: p.tint }]}>
        <Ionicons name={icon} size={20} color={p.goldStrong} />
      </View>
      <View style={styles.words}>
        <Text style={[styles.rowTitle, { color: p.text }]}>{title}</Text>
        {sub ? <Text style={[styles.sub, { color: p.textSecondary }]}>{sub}</Text> : null}
      </View>
      {value ? <Text style={[styles.value, { color: p.textSecondary }]}>{value}</Text> : null}
      {right !== undefined ? right : onPress ? <Ionicons name="chevron-forward" size={16} color={p.textMuted} /> : null}
    </View>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole={checked === undefined ? 'button' : 'switch'} accessibilityState={checked === undefined ? undefined : { checked }} accessibilityLabel={title}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerWords: { flex: 1 },
  title: { fontSize: 24, lineHeight: 36, fontFamily: font.bold },
  sub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  label: { fontSize: 13, lineHeight: 20, marginTop: 14, marginBottom: 6, fontFamily: font.bold },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 8 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  rowTitle: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  value: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
});
