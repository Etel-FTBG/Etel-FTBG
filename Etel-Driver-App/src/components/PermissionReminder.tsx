import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { checkAll, permsFor } from '../permissions/permissions';
import { HIDE_MS, openSetup, readHideUntil, saveHideUntil, showReminder } from '../permissions/later';
import { featureOn } from '../hub/apps';
import { useSession } from '../hub/session';

// Home screen: "some permissions are off". It never blocks anything; Allow opens the permission page, the cross hides it for a few days.
export default function PermissionReminder() {
  const { p: c } = useTheme();
  const role = useSession()?.role;
  const [show, setShow] = useState(false);

  const refresh = useCallback(async () => {
    const state = await checkAll();
    const missing = permsFor(role).filter((p) => state[p.key] === 'ask' || state[p.key] === 'settings').length;
    setShow(showReminder(featureOn('force_permissions', role), missing, await readHideUntil(), Date.now()));
  }, [role]);
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  if (!show) return null;
  return (
    <View style={[styles.card, { backgroundColor: c.tint, borderColor: c.gold }]}>
      <Pressable style={styles.main} onPress={() => openSetup()} accessibilityRole="button">
        <Ionicons name="alert-circle" size={22} color={c.goldStrong} />
        <View style={styles.words}>
          <Text style={[styles.t, { color: c.text }]}>Some phone permissions are off</Text>
          <Text style={[styles.s, { color: c.textSecondary }]}>Allow them so trips and alerts arrive on time. You can still use ETEL.</Text>
          <Text style={[styles.go, { color: c.goldStrong }]}>Allow</Text>
        </View>
      </Pressable>
      <Pressable style={styles.x} onPress={() => { setShow(false); saveHideUntil(Date.now() + HIDE_MS); }} accessibilityRole="button" accessibilityLabel={translate('Remind me later')}>
        <Ionicons name="close" size={20} color={c.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, marginTop: 12 },
  main: { flex: 1, flexDirection: 'row', gap: 10, padding: 12, minHeight: 56 },
  words: { flex: 1 },
  t: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  s: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  go: { fontSize: 14, lineHeight: 22, marginTop: 4, fontFamily: font.bold },
  x: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
