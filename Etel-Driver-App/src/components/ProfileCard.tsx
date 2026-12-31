import React, { useEffect, useState } from 'react';
import { Alert as RNAlert, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, translate, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { PRIVACY_URL, TERMS_URL } from '../legal/links';
import { Card, Label, Row } from './Rows';
import { askDeleteAccount } from '../account/deleteAccount';
import { useTheme } from '../theme/ThemeContext';
import { HubSession, ROLE_LABEL, hubSignOut } from '../hub/session';
import { goOfflineEverywhere } from '../hub/masterOnline';
import { isLockEnabled, isLockSupported, setLockEnabled } from '../security/appLock';
import { tap } from '../utils/haptics';
import { isLowData, setLowData } from '../data/lowData';
import { setCalendar, useCalendar } from '../calendar/calendarSetting';
import { nextPageSize, PAGE_SIZE_LABEL, setPageSize, usePageSize } from '../hub/pageSize';
import { reloadOpenPages } from '../hub/webHost';
import { useNavigation } from '@react-navigation/native';

// The Account page (approved picture A9): who is signed in, the app's settings, safety, and sign out.
// plain = without the name on top (the Profile of the native Driver shows it already).
export default function ProfileCard({ session, plain }: { session: HubSession; plain?: boolean }) {
  const { p, mode, toggle: toggleTheme } = useTheme();
  const { lang, toggle: toggleLang } = useLanguage();
  const navigation = useNavigation<any>();
  const [lockOn, setLockOn] = useState(false);
  const [lockOk, setLockOk] = useState(false);
  const [lowOn, setLowOn] = useState(isLowData());
  const cal = useCalendar();
  const pageSize = usePageSize();

  useEffect(() => {
    isLockSupported().then(setLockOk);
    isLockEnabled().then(setLockOn);
  }, []);

  async function toggleLock() {
    tap();
    const next = !lockOn;
    const done = await setLockEnabled(next);
    if (done) setLockOn(next);
    else if (next) RNAlert.alert(translate('Could not turn on the lock'), translate('Check that a fingerprint, face or screen lock is set up on this phone.'));
  }

  function toggleLow() {
    tap();
    const next = !lowOn;
    setLowOn(next);
    setLowData(next);
    if (next) RNAlert.alert(translate('Save mobile data is ON'), translate('The app checks for news less often and skips decorative pictures. Open the app again so every screen uses it.'));
  }

  function signOut() {
    RNAlert.alert(translate('Sign out of ETEL?'), translate('You will go offline and need to sign in again.'), [
      { text: translate('Cancel'), style: 'cancel' },
      {
        text: translate('Sign out'),
        style: 'destructive',
        onPress: async () => {
          await goOfflineEverywhere().catch(() => {});
          await hubSignOut();
        },
      },
    ]);
  }

  const initial = (session.name || '?').trim().charAt(0).toUpperCase();
  const sw = (on: boolean, run: () => void, label: string) => (
    <Switch value={on} onValueChange={run} trackColor={{ false: p.border, true: p.ok }} thumbColor="#FFFFFF" accessibilityLabel={translate(label)} />
  );
  const legal = (url: string, title: string) => navigation.navigate('WebApp', { appKey: 'id', url, title });
  return (
    <View>
      {plain ? null : <View style={[styles.who, { backgroundColor: p.navy }]}>
        <View style={[styles.avatar, { borderColor: p.goldFill }]}>
          <Text style={[styles.initial, { color: p.goldFill }]}>{initial}</Text>
        </View>
        <View style={styles.words}>
          <Text style={styles.name} numberOfLines={1}>{session.name}</Text>
          <Text style={styles.meta} numberOfLines={1}>
            {translate(ROLE_LABEL[session.role] || session.role)}{session.etelId ? ' · ' + session.etelId : ''}
          </Text>
        </View>
      </View>}

      <Label>App</Label>
      <Card>
        <Row icon="globe-outline" title="Language" value={lang === 'am' ? 'አማርኛ' : 'English'} onPress={() => { tap(); toggleLang(); }} />
        <Row icon="moon-outline" title="Dark mode" right={sw(mode === 'dark', () => { tap(); toggleTheme(); }, 'Dark mode')} />
        <Row icon="search-outline" title="Page size" value={translate(PAGE_SIZE_LABEL[pageSize])} onPress={() => { tap(); setPageSize(nextPageSize(pageSize)); setTimeout(reloadOpenPages, 50); }} />
        <Row icon="calendar-outline" title="Calendar" value={translate(cal === 'ethiopian' ? 'Ethiopian' : 'Gregorian')} onPress={() => { tap(); setCalendar(cal === 'ethiopian' ? 'gregorian' : 'ethiopian'); }} />
        <Row icon="cellular-outline" title="Save mobile data" right={sw(lowOn, toggleLow, 'Save mobile data')} />
      </Card>

      <Label>Safety</Label>
      <Card>
        {lockOk ? <Row icon="finger-print" title="Fingerprint or face lock" right={sw(lockOn, toggleLock, 'Fingerprint or face lock')} /> : null}
        <Row icon="phone-portrait-outline" title="Signed-in devices" onPress={() => navigation.navigate('Devices')} />
        <Row icon="shield-checkmark-outline" title="Privacy policy" onPress={() => legal(PRIVACY_URL, 'Privacy policy')} />
        <Row icon="document-text-outline" title="Terms of service" onPress={() => legal(TERMS_URL, 'Terms of service')} />
        <Row icon="trash-outline" title="Delete my account" onPress={() => askDeleteAccount(session, { alert: RNAlert.alert, translate, openPage: legal })} />
      </Card>

      <Pressable onPress={signOut} style={[styles.out, { borderColor: p.border, backgroundColor: p.surface }]} accessibilityRole="button" accessibilityLabel="Sign out">
        <Ionicons name="log-out-outline" size={20} color={p.danger} />
        <Text style={[styles.outText, { color: p.danger }]}>Sign out</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 16, padding: 14 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 18, fontFamily: font.bold },
  words: { flex: 1 },
  name: { color: '#FFFFFF', fontSize: 17, lineHeight: 26, fontFamily: font.bold },
  meta: { color: '#C9D0E0', fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  out: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, borderRadius: 14, borderWidth: 1.5, marginTop: 12 },
  outText: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
});
