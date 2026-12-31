import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInputProps, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, TextInput, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { Icon, Quiet } from './Bits';
import type { Debt } from './homeLogic';
import { LETTERS, weekBars } from './moneyLogic';

// The parts that the Money pages share: the top line, a card, a row, a field, a choice, the week bars.
export interface PageProps { user: number; debt: Debt | null; onBusy: (busy: boolean) => void; onChanged: () => void }

export function Head({ title, onBack, side }: { title: string; onBack?: () => void; side?: string }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={styles.head}>
      {onBack ? (
        <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={t('Back')}>
          <Ionicons name="arrow-back" size={24} color={p.text} />
        </Pressable>
      ) : null}
      <Text style={[styles.title, { color: p.text }]} accessibilityRole="header" numberOfLines={1}>{title}</Text>
      {side ? <Text style={[styles.pill, { color: p.text, borderColor: p.blue, backgroundColor: p.blueBg }]}>{side}</Text> : null}
    </View>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  const { p } = useTheme();
  return <View style={[styles.card, { borderColor: p.border, backgroundColor: p.surface }]}>{children}</View>;
}
// A line that opens a page (no chosen), or a way to choose (chosen = blue).
export function Row({ icon, title, sub, onPress, chosen, first }: { icon: Icon; title: string; sub: string; onPress: () => void; chosen?: boolean; first?: boolean }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole={chosen === undefined ? 'button' : 'radio'} accessibilityState={chosen === undefined ? undefined : { selected: chosen }}
      style={[styles.row, chosen === undefined ? [styles.item, { borderColor: p.border }, first && styles.first] : { borderColor: chosen ? p.blue : p.border, backgroundColor: chosen ? p.blueBg : p.surface }]}>
      <Ionicons name={icon} size={24} color={chosen ? p.blueText : p.textSecondary} />
      <View style={styles.flex}>
        <Text style={[styles.strong, { color: p.text }]}>{title}</Text>
        <Text style={[styles.small, { color: p.textSecondary }]}>{sub}</Text>
      </View>
      <Ionicons name={chosen === undefined ? 'chevron-forward' : chosen ? 'radio-button-on' : 'radio-button-off'} size={20} color={chosen ? p.blueText : p.textMuted} />
    </Pressable>
  );
}
// Label on the left, value on the right.
export function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { p } = useTheme();
  return (
    <View style={styles.line}>
      <Text style={[strong ? styles.strong : styles.sub, styles.shrink, { color: strong ? p.text : p.textSecondary }]}>{label}</Text>
      <Text style={[strong ? styles.strong : styles.sub, { color: p.text }]}>{value}</Text>
    </View>
  );
}
export function Field({ label, style, ...rest }: { label: string } & TextInputProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View>
      <Text style={[styles.sub, { color: p.textSecondary }]}>{label}</Text>
      <TextInput {...rest} accessibilityLabel={t(label)} placeholderTextColor={p.textMuted} style={[styles.input, { color: p.text, borderColor: p.border, backgroundColor: p.surface }, style]} />
    </View>
  );
}
export function Choice({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.choice, { borderColor: on ? p.blue : p.border, backgroundColor: on ? p.blueBg : p.surface }]}>
      <Text style={[styles.sub, { color: on ? p.blueText : p.text }, on && { fontFamily: font.bold }]}>{label}</Text>
    </Pressable>
  );
}
export function Note({ children }: { children: string }) {
  const { p } = useTheme();
  return <Text style={[styles.small, { color: p.textSecondary }]}>{children}</Text>;
}
export function Section({ children }: { children: string }) {
  const { p } = useTheme();
  return <Text style={[styles.strong, { color: p.text }]} accessibilityRole="header">{children}</Text>;
}
// Nothing to show yet: the wheel, or what to do when the answer did not come.
export function Wait({ fail, onRetry }: { fail: boolean; onRetry: () => void }) {
  const { p } = useTheme();
  if (!fail) return <ActivityIndicator color={p.gold} size="large" style={styles.load} />;
  return (
    <Card>
      <Text style={[styles.sub, { color: p.text }]}>Could not load. Try again.</Text>
      <Quiet icon="refresh" label="Try again" onPress={onRetry} />
    </Card>
  );
}
// Seven days, today is solid blue (approved picture 9).
export function Bars({ days, today }: { days: Parameters<typeof weekBars>[0]; today: string }) {
  const { p } = useTheme();
  const { lang, t } = useLanguage();
  const bars = weekBars(days, today);
  return (
    <View style={styles.bars} accessible accessibilityLabel={t('Earnings of the week, day by day')}>
      {bars.map((b, i) => (
        <View key={b.date} style={styles.bar}>
          <View style={[styles.fill, { height: Math.max(3, Math.round(b.part * 64)), backgroundColor: b.today ? p.blue : p.blueBg, borderColor: b.today ? p.blue : p.border }]} />
          <Text style={[styles.small, { color: b.today ? p.blueText : p.textMuted }, b.today && { fontFamily: font.bold }]}>{LETTERS[lang][i]}</Text>
        </View>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  page: { gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 24, lineHeight: 34, fontFamily: font.bold },
  pill: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 6, overflow: 'hidden' },
  card: { borderWidth: 1, borderRadius: 14, padding: 14, gap: 8 },
  row: { minHeight: 64, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  item: { borderWidth: 0, borderTopWidth: 1, borderRadius: 0 },
  first: { borderTopWidth: 0 },
  strong: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  small: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  input: { minHeight: 52, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, fontSize: 16, fontFamily: font.regular, marginTop: 4 },
  choice: { minHeight: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  load: { marginVertical: 40 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 92 },
  bar: { flex: 1, alignItems: 'center' },
  fill: { alignSelf: 'stretch', borderRadius: 6, borderWidth: 1 },
});
