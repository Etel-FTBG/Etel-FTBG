import React from 'react';
import { Animated, Image, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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
import { Rise, Stars, SunAndLake, useBreath, useStill } from './SoonScene';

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
  const still = useStill();
  const float = useBreath(5000, still);
  const pulse = useBreath(2200, still, 1800);

  return (
    <View style={styles.root}>
      <LinearGradient colors={['#050E27', '#0A1D4D', '#1B3F86', '#0D2355', '#040B1F']} locations={[0, 0.3, 0.52, 0.62, 1]} style={StyleSheet.absoluteFill} />
      <LightStatusIcons />
      <ScrollView
        contentContainerStyle={[styles.page, { paddingTop: Math.max(insets.top, 24) + 16, paddingBottom: insets.bottom + 24 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={GOLD} colors={[GOLD]} />}>
        <Stars still={still} />
        <Rise delay={0} still={still}>
          <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
            <Image source={require('../../assets/etel-master.png')} style={styles.coin} accessibilityLabel="ETEL" />
          </Animated.View>
        </Rise>
        <Rise delay={350} still={still}>
          <Text style={styles.am}><Text style={styles.gold}>በቅርብ ቀን</Text> በሀዋሳ</Text>
        </Rise>
        <Rise delay={600} still={still}>
          <Text style={styles.en}><Text style={styles.gold}>Coming soon</Text> to Hawassa</Text>
        </Rise>
        <Rise delay={850} still={still}>
          {message ? <Text style={styles.message}>{message}</Text> : null}
        </Rise>

        <SunAndLake still={still} />

        <Rise delay={1200} still={still}>
        <Text style={styles.gifts}>Bigger things, gifts and benefits are coming.</Text>
        <Animated.View style={{ transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] }) }] }}>
          <Pressable style={[styles.btn, styles.main]} accessibilityRole="button" onPress={() => open(JOIN_URL, 'Create an Etel-ID')}>
            <Text style={styles.mainText}>Create an Etel-ID</Text>
          </Pressable>
        </Animated.View>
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
        </Rise>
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
