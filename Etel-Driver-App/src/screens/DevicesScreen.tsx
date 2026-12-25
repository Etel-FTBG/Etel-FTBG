import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Alert, translate, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { fmtDate } from '../calendar/dateFormat';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { ScreenHeader } from '../components/Rows';
import { Device, myDevices, signOutDevice, signOutOtherDevices } from '../api/devices';
import { ago, deviceIcon, ordered, othersCount } from '../devices/devicesLogic';

// "Signed-in devices": every phone or browser this account is signed in on, with a button to sign one out (for a lost phone) or all the others.
export default function DevicesScreen() {
  const { lang } = useLanguage();
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const am = lang === 'am';
  const cal = useCalendar();
  const when = (at: string | null) => {
    const r = ago(at, now, am);
    return /^\d{4}-\d{2}-\d{2}$/.test(r) ? fmtDate(r, cal, am) : r;   // older than a week: a date, in the chosen calendar
  };
  const [list, setList] = useState<Device[] | null>(null);
  const [now, setNow] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await myDevices();
      setList(ordered(r.devices));
      setNow(r.now);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : 'Could not load your devices.');
      setList((cur) => cur || []);
    } finally {
      setRefreshing(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  function signOutOne(d: Device) {
    Alert.alert(translate('Sign out this device?'), d.label + '. ' + translate('It will need to sign in again.'), [
      { text: translate('Cancel'), style: 'cancel' },
      {
        text: translate('Sign out'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await signOutDevice(d.id);
          } catch (e) {
            setErr(e instanceof Error && e.message ? e.message : 'Could not sign it out.');
          }
          setBusy(false);
          load();
        },
      },
    ]);
  }
  function signOutOthers() {
    Alert.alert(translate('Sign out all other devices?'), translate('Only this phone stays signed in.'), [
      { text: translate('Cancel'), style: 'cancel' },
      {
        text: translate('Sign out all'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await signOutOtherDevices();
          } catch (e) {
            setErr(e instanceof Error && e.message ? e.message : 'Could not sign them out.');
          }
          setBusy(false);
          load();
        },
      },
    ]);
  }

  const box = [styles.card, { backgroundColor: p.surface, borderColor: p.border }];
  const muted = [styles.sub, { color: p.textSecondary }];
  return (
    <ScrollView
      style={{ backgroundColor: p.bg }}
      contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 12 }]}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={p.gold} onRefresh={() => { setRefreshing(true); load(); }} />}
    >
      <ScreenHeader title="Signed-in devices" onBack={() => navigation.goBack()} />
      <Text style={[styles.lead, { color: p.textSecondary }]}>Phones and browsers where this account is signed in. If you lost a phone, sign it out here.</Text>
      {err ? <Text style={[styles.lead, { color: p.danger }]}>{err}</Text> : null}
      {list === null ? <ActivityIndicator color={p.gold} style={{ marginTop: 24 }} /> : null}
      {list && list.length === 0 && !err ? <View style={box}><Text style={muted}>No devices to show.</Text></View> : null}
      {(list || []).map((d) => (
        <View key={d.id} style={box}>
          <View style={[styles.icon, { backgroundColor: d.current ? p.okBg : p.tint }]}>
            <Ionicons name={deviceIcon(d.label)} size={20} color={d.current ? p.ok : p.goldStrong} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.name, { color: p.text }]}>{d.label}</Text>
            <Text style={muted}>
              {(d.current ? translate('This phone') + ' - ' : '') + translate('Active') + ' ' + (when(d.last_seen) || '-') + (d.ip ? ' - ' + d.ip : '')}
            </Text>
            <Text style={muted}>{translate('Signed in') + ' ' + (when(d.signed_in_at) || '-')}</Text>
          </View>
          {!d.current ? (
            <Pressable disabled={busy} onPress={() => signOutOne(d)} style={[styles.out, { borderColor: p.danger }]} accessibilityRole="button" accessibilityLabel={'Sign out ' + d.label}>
              <Text style={[styles.outText, { color: p.danger }]}>Sign out</Text>
            </Pressable>
          ) : null}
        </View>
      ))}
      {list && othersCount(list) > 0 ? (
        <Pressable disabled={busy} onPress={signOutOthers} style={[styles.primary, { backgroundColor: p.goldFill }]} accessibilityRole="button">
          <Text style={[styles.primaryText, { color: p.onGold }]}>Sign out all other devices</Text>
        </Pressable>
      ) : null}
      <Text style={[styles.foot, { color: p.textSecondary }]}>If you do not recognise a device, sign it out and change your password.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 40 },
  lead: { fontSize: 14, lineHeight: 21, marginBottom: 12, fontFamily: font.regular },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 10 },
  icon: { width: 36, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  sub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  out: { minHeight: 44, justifyContent: 'center', borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 12 },
  outText: { fontSize: 14, fontFamily: font.bold },
  primary: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  primaryText: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  foot: { fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 14, fontFamily: font.regular },
});
