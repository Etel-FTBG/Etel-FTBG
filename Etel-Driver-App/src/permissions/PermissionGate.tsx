import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { Text } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { SHORT_WHY, setupWords } from './setupWords';
import { PermKey, PermState, askPerm, checkAll, permsFor } from './permissions';
import { useSession } from '../hub/session';
import { featureOn } from '../hub/apps';
import { useHubConfig } from '../hub/appConfig';
import { openSetup, readLater, saveLater, showSetup, useReopened } from './later';

// ETEL works best with these, so this page shows at first open until each one that the account can use is allowed. It never locks anyone out:
// some phones can not allow one of them, so "allow later" opens the app and the home screen reminds (components/PermissionReminder). It
// re-checks each time the person comes back from the phone's Settings, and goes away by itself once nothing is missing.
// The owner can switch the page and the reminder off, or limit them to admins, in Admin > ETEL app > Features.
export default function PermissionGate({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { p: c } = useTheme();
  const session = useSession();
  useHubConfig(!!session, 0);                 // loads the owner's switch (kept on the phone from the last time)
  const role = session?.role;
  const list = permsFor(role);
  const force = featureOn('force_permissions', role);
  const [state, setState] = useState<Record<PermKey, PermState> | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [saidLater, setSaidLater] = useState<boolean | null>(null);
  const reopened = useReopened();
  useEffect(() => { readLater().then(setSaidLater); }, []);
  const later = () => { saveLater(); setSaidLater(true); openSetup(false); };

  const refresh = useCallback(async () => setState(await checkAll()), []);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const missing = state ? list.filter((p) => state[p.key] === 'ask' || state[p.key] === 'settings') : [];

  // One at a time, in order: each system dialog (or Settings page) has to finish before the next one opens.
  const allowAll = async () => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    try {
      for (const p of list) {
        const cur = (await checkAll())[p.key];
        if (cur === 'ask' || cur === 'settings') await askPerm(p.key);
      }
    } finally {
      running.current = false;
      setBusy(false);
      refresh();
    }
  };

  const bar = <StatusBar style={c.mode === 'dark' ? 'light' : 'dark'} />;
  if (!state || saidLater === null) {
    return (
      <View style={[styles.root, styles.center, { backgroundColor: c.bg }]}>
        {bar}
        <ActivityIndicator color={c.gold} size="large" />
      </View>
    );
  }
  if (!showSetup(force, missing.length, saidLater, reopened)) return <>{children}</>;

  const done = list.length - missing.length;
  const words = setupWords(done, list.length);
  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: Math.max(insets.top, 24) + 14 }]}>
      {bar}
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.h1, { color: c.text }]}>Set up ETEL</Text>
        <Text style={[styles.sub, { color: c.textSecondary }]}>{words.line}</Text>
        <View style={styles.steps}>
          {list.map((p, i) => (
            <View key={p.key} style={[styles.step, { backgroundColor: i < done ? c.ok : c.border }]} />
          ))}
        </View>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          {list.map((p, i) => {
            const st = state[p.key];
            const ok = st === 'granted' || st === 'na';
            return (
              <View key={p.key} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                <View style={[styles.ico, { backgroundColor: ok ? c.okBg : c.tint }]}>
                  <Ionicons name={(ok ? 'checkmark' : p.icon) as keyof typeof Ionicons.glyphMap} size={20} color={ok ? c.ok : c.goldStrong} />
                </View>
                <View style={styles.words}>
                  <Text style={[styles.rt, { color: c.text }]}>{p.title}</Text>
                  <Text style={[styles.rw, { color: c.textSecondary }]}>{SHORT_WHY[p.key]}</Text>
                </View>
                {!ok ? (
                  <Pressable style={styles.allow} onPress={() => askPerm(p.key).then(refresh)} accessibilityRole="button" accessibilityLabel={'Allow ' + p.title}>
                    <View style={[styles.pill, { borderColor: c.gold }]}>
                      <Text style={[styles.allowT, { color: c.goldStrong }]}>{p.key === 'autostart' ? 'Open' : st === 'settings' ? 'Settings' : 'Allow'}</Text>
                    </View>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </View>
      </ScrollView>
      <View style={[styles.bottom, { backgroundColor: c.surface, borderTopColor: c.border, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable style={[styles.cta, { backgroundColor: c.goldFill }, busy && { opacity: 0.6 }]} onPress={allowAll} disabled={busy} accessibilityRole="button">
          <Text style={[styles.ctaT, { color: c.onGold }]}>{busy ? 'Please wait…' : words.button}</Text>
        </Pressable>
        <Pressable onPress={later} style={styles.link} accessibilityRole="button">
          <Text style={[styles.linkT, { color: c.text }]}>Use ETEL now, allow later</Text>
        </Pressable>
        <Pressable onPress={() => Linking.openSettings().catch(() => {})} style={styles.link} accessibilityRole="button">
          <Text style={[styles.linkT, { color: c.textSecondary }]}>Open phone settings</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 16, paddingBottom: 16 },
  h1: { fontSize: 24, lineHeight: 36, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, marginTop: 4, fontFamily: font.regular },
  steps: { flexDirection: 'row', gap: 6, marginTop: 10 },
  step: { flex: 1, height: 4, borderRadius: 2 },
  card: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 2, marginTop: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 62, paddingVertical: 8 },
  ico: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  words: { flex: 1 },
  rt: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  rw: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  allow: { minHeight: 44, justifyContent: 'center' },
  pill: { minHeight: 34, borderWidth: 1.5, borderRadius: 17, paddingHorizontal: 12, justifyContent: 'center' },
  allowT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  bottom: { borderTopWidth: 1, paddingHorizontal: 16, paddingTop: 10 },
  cta: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaT: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
});
