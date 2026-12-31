import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { birr } from './homeLogic';
import { leftText, ringTurn } from './rideLogic';

// The small parts of the native Driver: the ONE gold button, the quiet button, an amount of money, a blue link, the countdown ring.
export type Icon = keyof typeof Ionicons.glyphMap;
interface BtnProps { icon?: Icon; label: string; onPress: () => void; busy?: boolean; off?: boolean; n?: number } // n = a number on it (new messages)

export function Gold({ icon, label, onPress, busy, off }: BtnProps) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={busy || off} accessibilityRole="button" accessibilityState={{ busy: !!busy, disabled: !!off }} style={[styles.btn, { backgroundColor: p.goldFill }, busy && styles.wait, off && styles.off]}>
      {busy ? <ActivityIndicator color={p.onGold} /> : icon ? <Ionicons name={icon} size={20} color={p.onGold} /> : null}
      <Text style={[styles.btnT, { color: p.onGold }]}>{label}</Text>
    </Pressable>
  );
}
export function Quiet({ icon, label, onPress, busy }: BtnProps) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" style={[styles.btn, styles.line, { backgroundColor: p.surface, borderColor: p.border }, busy && styles.wait]}>
      {icon ? <Ionicons name={icon} size={20} color={p.text} /> : null}
      <Text style={[styles.btnT, { color: p.text }]}>{label}</Text>
    </Pressable>
  );
}
export function Act({ icon, label, onPress, off, n }: BtnProps) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button" style={[styles.act, { borderColor: p.border }, off && styles.dim]}>
      <Ionicons name={icon as Icon} size={20} color={p.text} />
      {n ? <Text style={[styles.actN, { backgroundColor: p.blue }]}>{n > 9 ? '9+' : String(n)}</Text> : null}
      <Text style={[styles.actT, { color: p.text }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}
export function Money({ n, big }: { n: unknown; big?: boolean }) {
  const { p } = useTheme();
  return <Text style={[big ? styles.big : styles.amt, { color: p.moneyText, backgroundColor: p.moneyBg }]}>{'ETB ' + birr(n)}</Text>;
}
export function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.link}>
      <Text style={[styles.linkT, { color: p.blueText }]}>{label}</Text>
    </Pressable>
  );
}
// A line of news on a sheet: blue = good to know, red = it did not work.
export function Say({ text, bad }: { text: string; bad?: boolean }) {
  const { p } = useTheme();
  return (
    <View style={[styles.say, { backgroundColor: bad ? p.warnBg : p.blueBg }]} accessibilityLiveRegion="polite">
      <Ionicons name={bad ? 'alert-circle-outline' : 'information-circle-outline'} size={20} color={bad ? p.danger : p.blueText} />
      <Text style={[styles.sayT, { color: p.text }]}>{text}</Text>
    </View>
  );
}

const SIZE = 64;
const WIDE = 7;
export function Ring({ part, left, label }: { part: number; left: number | null; label: string }) {
  const { p } = useTheme();
  const turn = ringTurn(part);
  const arc = (deg: number, side: 'left' | 'right') => (
    <View style={[styles.half, side === 'right' ? styles.right : styles.leftHalf]}>
      <View style={[styles.circle, side === 'right' && styles.shift, { borderTopColor: p.blue, borderRightColor: p.blue, transform: [{ rotate: `${deg - 135}deg` }] }]} />
    </View>
  );
  return (
    <View style={styles.ring} accessible accessibilityRole="timer" accessibilityLabel={label}>
      <View style={[styles.circle, styles.under, { borderColor: p.surfaceAlt }]} />
      {turn.right === null ? null : arc(turn.right, 'right')}
      {turn.left === null ? null : arc(turn.left, 'left')}
      <Text style={[styles.ringT, { color: p.text }]}>{leftText(left)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 12 },
  line: { borderWidth: 1 },
  wait: { opacity: 0.7 },
  off: { opacity: 0.55 },
  act: { flex: 1, minHeight: 56, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4 },
  actT: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  actN: { position: 'absolute', top: 4, left: '56%', minWidth: 20, borderRadius: 10, paddingHorizontal: 4, overflow: 'hidden', textAlign: 'center', color: '#FFFFFF', fontSize: 13, lineHeight: 20, fontFamily: font.bold },
  dim: { opacity: 0.45 },
  btnT: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  big: { fontSize: 32, lineHeight: 44, fontFamily: font.bold, borderRadius: 10, paddingHorizontal: 10, overflow: 'hidden', alignSelf: 'flex-start', marginTop: 2 },
  amt: { fontSize: 16, lineHeight: 26, fontFamily: font.bold, borderRadius: 8, paddingHorizontal: 8, overflow: 'hidden' },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  linkT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  say: { borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sayT: { flex: 1, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  ring: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  circle: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: WIDE, borderColor: 'transparent' },
  under: { position: 'absolute', left: 0, top: 0 },
  half: { position: 'absolute', top: 0, width: SIZE / 2, height: SIZE, overflow: 'hidden' },
  right: { left: SIZE / 2 },
  leftHalf: { left: 0 },
  shift: { marginLeft: -SIZE / 2 },
  ringT: { fontSize: 20, lineHeight: 28, fontFamily: font.bold },
});
