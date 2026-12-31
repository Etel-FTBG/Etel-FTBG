import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert as RNAlert, Image, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { Company, companiesFor, loadAlertPrefs, setAlerts, setCompanyOnline, useCompanyState } from '../hub/companies';
import { EtelRole } from '../hub/session';
import { alertWords, getPushStatus, subscribePushStatus } from '../notifications/pushStatus';
import { tap } from '../utils/haptics';

// One card per company the account works in, each with its own Alerts switch (the bell) and its own Online switch.
export default function CompaniesCard({ role }: { role: EtelRole }) {
  const { p } = useTheme();
  const st = useCompanyState();
  const [busy, setBusy] = useState<string | null>(null);
  const list = companiesFor(role);
  const [push, setPush] = useState(getPushStatus());
  useEffect(() => {
    setPush(getPushStatus());
    return subscribePushStatus(setPush);
  }, []);

  useEffect(() => {
    loadAlertPrefs();
  }, []);

  if (list.length === 0) return null;

  async function toggleOnline(c: Company, on: boolean) {
    tap();
    setBusy(c.key);
    try {
      await setCompanyOnline(c.key, on);
    } catch (e) {
      RNAlert.alert(translate('Could not go online'), e instanceof Error ? translate(e.message) : translate('Please try again.'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      {list.map((c) => {
        const on = st.online[c.key];
        const alerts = st.alerts[c.key];
        const words = alertWords(alerts, push);
        return (
          <View key={c.key} style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
            <Image source={c.logo} style={styles.logo} />
            <View style={styles.who}>
              <Text style={[styles.title, { color: p.text }]}>{c.title}</Text>
              <Text style={[styles.sub, { color: p.textSecondary }]}>{translate(on ? 'Online' : 'Offline') + (words ? ' · ' + translate(words) : '')}</Text>
            </View>
            <Pressable
              onPress={() => {
                tap();
                setAlerts(c.key, !alerts);
              }}
              style={[styles.bell, { backgroundColor: alerts ? p.tint : p.surfaceAlt }]}
              accessibilityRole="switch"
              accessibilityState={{ checked: alerts }}
              accessibilityLabel={c.title + ' alerts'}>
              <Ionicons name={alerts ? 'notifications' : 'notifications-off-outline'} size={20} color={alerts ? p.goldStrong : p.textMuted} />
            </Pressable>
            <View style={styles.toggle}>
              {busy === c.key ? (
                <ActivityIndicator color={p.gold} />
              ) : (
                <Switch value={on} onValueChange={(v) => toggleOnline(c, v)} trackColor={{ false: p.border, true: p.ok }} thumbColor="#FFFFFF" accessibilityLabel={c.title + ' online'} />
              )}
            </View>
          </View>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, borderWidth: 1, marginBottom: 12 },
  logo: { width: 44, height: 44, resizeMode: 'contain' },
  who: { flex: 1 },
  title: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  sub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  bell: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  toggle: { minWidth: 52, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
