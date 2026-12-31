import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import LightStatusIcons from '../components/LightStatusIcons';
import { askPerm, checkPerm, PermState } from '../permissions/permissions';
import { READY, READY_LATER_KEY, ReadyKey, showReady } from '../permissions/phoneReady';
import { runningTrip } from '../location/backgroundLocationTask';
import { nativeDriver } from '../driver/nativeDriver';

type Props = NativeStackScreenProps<RootStackParamList, 'PhoneReady'>;
type States = Record<ReadyKey, PermState>;

export async function readyStates(): Promise<States> {
  const out = {} as States;
  for (const r of READY) out[r.key] = await checkPerm(r.key);
  return out;
}
export const missingOf = (s: States) => READY.filter((r) => s[r.key] === 'ask' || s[r.key] === 'settings');

// Must "Get this phone ready" show now, before the Driver opens?
export async function phoneSetupDue(): Promise<boolean> {
  const laterAt = Number(await SecureStore.getItemAsync(READY_LATER_KEY).catch(() => null)) || 0;
  const missing = missingOf(await readyStates()).length;
  const inTrip = (await runningTrip()) > 0;
  return showReady({ appGps: true, missing, laterAt, inTrip, fromAlert: false, now: Date.now() });
}

// Asked and explained, never required: "Do it later" opens the Driver at once.
export default function PhoneReadyScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { p } = useTheme();
  const [states, setStates] = useState<States | null>(null);
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => readyStates().then(setStates).catch(() => {}), []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); }); // back from the phone's Settings
    return () => sub.remove();
  }, [refresh]);

  const openDriver = () => (nativeDriver.isOn() ? navigation.navigate('DriverHome', undefined, { pop: true }) : navigation.replace('WebApp', { appKey: 'driver', skipSetup: true }));
  const later = () => {
    SecureStore.setItemAsync(READY_LATER_KEY, String(Date.now())).catch(() => {});
    openDriver();
  };
  const ask = async (key: ReadyKey) => {
    if (busy) return;
    setBusy(true);
    try {
      await askPerm(key);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const missing = states ? missingOf(states) : [];
  const info = p.mode === 'dark' ? { bg: '#14233F', icon: '#6EA8FF' } : { bg: '#E3EEFF', icon: '#1D6FD8' };
  return (
    <View style={[styles.root, { backgroundColor: p.bg, paddingTop: Math.max(insets.top, 24) + 16, paddingBottom: Math.max(insets.bottom, 12) }]}>
      {p.mode === 'dark' ? <LightStatusIcons /> : null}
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: p.text }]} accessibilityRole="header">Get this phone ready</Text>
        <Text style={[styles.sub, { color: p.textSecondary }]}>So you do not lose trips or kilometres.</Text>
        {!states ? <ActivityIndicator color={p.gold} size="large" style={styles.wait} /> : READY.filter((r) => states[r.key] !== 'na').map((r) => (
          <View key={r.key} style={[styles.row, { borderBottomColor: p.border }]}>
            <Ionicons name={r.icon as keyof typeof Ionicons.glyphMap} size={24} color={p.textSecondary} style={styles.ico} />
            <View style={styles.words}>
              <Text style={[styles.title, { color: p.text }]}>{r.title}</Text>
              <Text style={[styles.why, { color: p.textSecondary }]}>{r.why}</Text>
            </View>
            {states[r.key] === 'granted' ? (
              <View style={styles.ready}>
                <Ionicons name="checkmark" size={18} color={p.ok} />
                <Text style={[styles.readyT, { color: p.ok }]}>Ready</Text>
              </View>
            ) : (
              <Pressable onPress={() => ask(r.key)} disabled={busy} accessibilityRole="button" style={[styles.on, { borderColor: p.gold, backgroundColor: p.tint }]}>
                <Text style={[styles.onT, { color: p.goldStrong }]}>Turn on</Text>
              </Pressable>
            )}
          </View>
        ))}
        <View style={[styles.note, { backgroundColor: info.bg }]}>
          <Ionicons name="shield-checkmark-outline" size={22} color={info.icon} />
          <Text style={[styles.noteT, { color: p.text }]}>ETEL reads your place only while you are online.</Text>
        </View>
        {states ? (
          <Pressable onPress={() => (missing.length ? ask(missing[0].key) : openDriver())} disabled={busy} accessibilityRole="button" style={[styles.btn, { backgroundColor: p.goldFill }, busy && styles.busy]}>
            <Text style={[styles.btnT, { color: p.onGold }]}>{missing.length ? missing[0].next : 'Open ETEL Driver'}</Text>
          </Pressable>
        ) : null}
        {!states || missing.length ? (
          <Pressable onPress={later} accessibilityRole="button" style={[styles.btn, styles.quiet, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Text style={[styles.btnT, { color: p.text }]}>Do it later</Text>
          </Pressable>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: 18, paddingBottom: 16 },
  h1: { fontSize: 24, lineHeight: 36, fontFamily: font.bold },
  sub: { fontSize: 15, lineHeight: 23, marginBottom: 8, fontFamily: font.regular },
  wait: { marginVertical: 60 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, paddingVertical: 10, borderBottomWidth: 1 },
  ico: { width: 40, textAlign: 'center' },
  words: { flex: 1 },
  title: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  why: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  readyT: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  on: { minHeight: 44, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 16, justifyContent: 'center' },
  onT: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 14, padding: 14, marginTop: 14 },
  noteT: { flex: 1, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 12, paddingHorizontal: 12 },
  quiet: { borderWidth: 1, marginTop: 8 },
  busy: { opacity: 0.6 },
  btnT: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
});
