import React, { useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { RootStackParamList } from '../navigation/types';
import { textFor } from '../hub/hubContent';
import { tap } from '../utils/haptics';
import SignInCard from './SignInCard';
import AppUpdateCard from './AppUpdateCard';
import UpdateStatus from './UpdateStatus';

// The first screen before signing in (approved picture A1): a navy top with the master logo, then the sign-in card.
export default function SignedOutHome({ refreshing, onRefresh }: { refreshing: boolean; onRefresh: () => void }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { p } = useTheme();
  const { lang, toggle } = useLanguage();
  // Light status icons over the navy. Mounted one step late so it wins over the app's own status bar.
  const focused = useIsFocused();
  const [late, setLate] = useState(false);
  useEffect(() => setLate(true), []);
  const top = Math.max(insets.top, 24);

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {late && focused ? <StatusBar style="light" /> : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={p.gold} colors={[p.gold]} progressBackgroundColor={p.surface} />}>
        <View style={[styles.hero, { backgroundColor: p.navy, paddingTop: top + 20 }]}>
          <Image source={require('../../assets/etel-master.png')} style={styles.coin} accessibilityLabel="ETEL" />
          <Text style={[styles.wordmark, { color: p.goldFill }]}>ETEL</Text>
          <Text style={styles.tagline}>{textFor('tagline', lang) || 'One account for every ETEL app'}</Text>
        </View>

        <View style={styles.pad}>
          <SignInCard />
          <AppUpdateCard />
          <View style={styles.trust}>
            <View style={styles.item}>
              <Ionicons name="shield-checkmark-outline" size={16} color={p.textSecondary} />
              <Text style={[styles.itemText, { color: p.textSecondary }]}>Secured by Etel-ID</Text>
            </View>
            <Pressable onPress={() => { tap(); toggle(); }} style={styles.item} accessibilityRole="button" accessibilityLabel="English or Amharic">
              <Ionicons name="globe-outline" size={16} color={p.textSecondary} />
              <Text style={[styles.itemText, { color: p.textSecondary }]}>EN / አማ</Text>
            </Pressable>
            <Pressable onPress={() => navigation.navigate('Help')} style={styles.item} accessibilityRole="button">
              <Ionicons name="help-circle-outline" size={17} color={p.textSecondary} />
              <Text style={[styles.itemText, { color: p.textSecondary }]}>Help</Text>
            </Pressable>
          </View>
          <UpdateStatus />
        </View>
      </ScrollView>
      {/* Keeps the status icons on navy when the page scrolls. */}
      <View pointerEvents="none" style={[styles.strip, { height: top, backgroundColor: p.navy }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
  hero: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 46 },
  coin: { width: 132, height: 132, resizeMode: 'contain' },
  wordmark: { fontSize: 30, letterSpacing: 4, marginTop: 12, fontFamily: font.bold },
  tagline: { color: '#C9D0E0', fontSize: 15, lineHeight: 23, marginTop: 4, textAlign: 'center', fontFamily: font.regular },
  pad: { paddingHorizontal: 16, marginTop: -26 },
  trust: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16, marginTop: 8 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  itemText: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
});
