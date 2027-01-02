import React from 'react';
import { Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { RootStackParamList } from '../navigation/types';
import { SITE_ORIGIN } from '../hub/apps';
import { Soon } from '../hub/soon';
import { tap } from '../utils/haptics';
import LightStatusIcons from './LightStatusIcons';

// The app's Coming Soon screen, the same look and words as the website's (EtelGroup/js/etel-soon-ui.js). Shown to someone signed out
// while the website's switch is ON. Members still sign in; anyone can get an Etel-ID; drivers, couriers and shops can register.
const JOIN_URL = 'https://ethelmarket.com/EtelId/';
const PHONES = [['0961 159 999', 'tel:+251961159999'], ['0989 184 444', 'tel:+251989184444']];
const GOLD = '#F6C22B';

export default function ComingSoon({ soon, onSignIn, refreshing, onRefresh }: { soon: Soon; onSignIn: () => void; refreshing: boolean; onRefresh: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { lang, toggle } = useLanguage();
  const open = (url: string, title: string) => navigation.navigate('WebApp', { appKey: 'id', url, title });
  const message = (lang === 'am' && soon.am) || soon.en;

  return (
    <View style={styles.root}>
      <LightStatusIcons />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: Math.max(insets.top, 24) + 16, paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GOLD} colors={[GOLD]} />}>
        <Image source={require('../../assets/etel-master.png')} style={styles.coin} accessibilityLabel="ETEL" />
        <Text style={styles.am}><Text style={styles.gold}>በቅርብ ቀን</Text> በሀዋሳ</Text>
        <Text style={styles.en}><Text style={styles.gold}>Coming soon</Text> to Hawassa</Text>
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <View style={styles.horizon}>
          <View style={styles.sun} />
        </View>
        <View style={styles.line} />

        <Text style={styles.gifts}>Bigger things, gifts and benefits are coming.</Text>
        <Pressable style={[styles.btn, styles.main]} accessibilityRole="button" onPress={() => open(JOIN_URL, 'Create an Etel-ID')}>
          <Text style={styles.mainText}>Create an Etel-ID</Text>
        </Pressable>
        <Pressable style={[styles.btn, styles.ghost]} accessibilityRole="button" onPress={() => open(SITE_ORIGIN + '/apply.html?source=app', 'Work with ETEL')}>
          <Text style={styles.ghostText}>Driver, Courier or Business: register</Text>
        </Pressable>
        <View style={styles.calls}>
          {PHONES.map(([shown, url]) => (
            <Pressable key={url} style={[styles.call, styles.ghost]} accessibilityRole="button" onPress={() => { Linking.openURL(url).catch(() => {}); }}>
              <Ionicons name="call" size={16} color="#FFE08A" />
              <Text style={styles.ghostText}>{shown}</Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.foot}>
          <Pressable style={styles.link} accessibilityRole="button" onPress={() => { tap(); onSignIn(); }}>
            <Text style={styles.linkText}>Member sign in</Text>
          </Pressable>
          <Pressable style={styles.link} accessibilityRole="button" accessibilityLabel="English or Amharic" onPress={() => { tap(); toggle(); }}>
            <Text style={styles.linkText}>EN / አማ</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#061230' },
  page: { paddingHorizontal: 20, alignItems: 'stretch' },
  coin: { width: 120, height: 120, resizeMode: 'contain', alignSelf: 'center', marginBottom: 14 },
  am: { color: '#FFFFFF', fontSize: 31, lineHeight: 46, textAlign: 'center', fontFamily: font.bold },
  en: { color: '#FFFFFF', fontSize: 26, lineHeight: 38, textAlign: 'center', fontFamily: font.bold },
  gold: { color: GOLD },
  message: { color: '#C9D3EC', fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 6, fontFamily: font.regular },
  horizon: { height: 66, overflow: 'hidden', alignItems: 'center', marginTop: 14 },
  sun: { width: 132, height: 132, borderRadius: 66, backgroundColor: GOLD },
  line: { height: 2, backgroundColor: 'rgba(246,194,43,0.55)', marginHorizontal: -20, marginBottom: 16 },
  gifts: { color: '#FFFFFF', fontSize: 17, lineHeight: 26, textAlign: 'center', marginBottom: 14, fontFamily: font.bold },
  btn: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginBottom: 10 },
  main: { backgroundColor: GOLD },
  mainText: { color: '#061230', fontSize: 17, lineHeight: 25, textAlign: 'center', fontFamily: font.bold },
  ghost: { borderWidth: 1.5, borderColor: 'rgba(246,194,43,0.75)' },
  ghostText: { color: '#FFE08A', fontSize: 15, lineHeight: 23, textAlign: 'center', fontFamily: font.bold },
  calls: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  call: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 25, paddingHorizontal: 14 },
  foot: { flexDirection: 'row', justifyContent: 'center', gap: 28, marginTop: 10 },
  link: { minHeight: 44, justifyContent: 'center' },
  linkText: { color: '#DFE7FB', fontSize: 15, lineHeight: 23, textDecorationLine: 'underline', fontFamily: font.regular },
});
