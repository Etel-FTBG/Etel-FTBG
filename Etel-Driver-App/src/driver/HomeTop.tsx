import React from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { HomeState } from './homeLogic';

const WORD: Record<HomeState, string> = { loading: 'Loading', offline: 'Offline', online: 'Online', trip: 'On a trip' };

// The row on the map: status, city, language, menu. Below it "Busy now" when some places are busy.
export default function HomeTop({ top, state, city, busy, onMenu, onBusy }: { top: number; state: HomeState; city: string; busy: string; onMenu: () => void; onBusy: () => void }) {
  const { p } = useTheme();
  const { lang, toggle, t } = useLanguage();
  const small = useWindowDimensions().width < 380; // no pin before the city, so its name is whole
  const box = { backgroundColor: p.surface, borderColor: p.border };
  const live = state === 'online' || state === 'trip';
  return (
    <View style={[styles.wrap, { top }]} pointerEvents="box-none">
      <View style={styles.row} pointerEvents="box-none">
        <View style={[styles.pill, styles.status, box]} accessible accessibilityLabel={t(WORD[state])}>
          <Image source={require('../../assets/apps/driver.png')} style={styles.logo} />
          <View style={[styles.dot, { backgroundColor: live ? p.ok : p.textMuted }]} />
          <Text style={[styles.strong, { color: p.text }]} numberOfLines={1}>{WORD[state]}</Text>
        </View>
        <View style={styles.gap} pointerEvents="none" />
        {city ? (
          <View style={[styles.pill, styles.city, box]}>
            {small ? null : <Ionicons name="location-outline" size={18} color={p.blue} />}
            <Text style={[styles.word, { color: p.text }]} numberOfLines={1}>{city}</Text>
          </View>
        ) : null}
        <Pressable onPress={toggle} style={[styles.round, box]} accessibilityRole="button" accessibilityLabel={lang === 'am' ? 'English' : 'Amharic'}>
          <Text style={[styles.word, { color: p.text }]}>{lang === 'am' ? 'አማ' : 'EN'}</Text>
        </Pressable>
        <Pressable onPress={onMenu} style={[styles.round, box]} accessibilityRole="button" accessibilityLabel={t('Menu')}>
          <Ionicons name="menu" size={22} color={p.text} />
        </Pressable>
      </View>
      {busy ? (
        <Pressable onPress={onBusy} accessibilityRole="button" style={[styles.busy, { backgroundColor: p.warnBg }]}>
          <Ionicons name="flame-outline" size={18} color={p.warnText} />
          <Text style={[styles.busyT, { color: p.warnText }]} numberOfLines={1}>{t('Busy now') + ': ' + busy}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const shadow = { elevation: 3, shadowColor: '#061230', shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 2 } };
const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  gap: { flex: 1 },
  pill: { height: 44, borderRadius: 22, borderWidth: 1, flexDirection: 'row', alignItems: 'center', ...shadow },
  status: { gap: 8, paddingLeft: 6, paddingRight: 12, flexShrink: 0 },
  logo: { width: 32, height: 32, borderRadius: 16 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  strong: { fontSize: 15, lineHeight: 23, fontFamily: font.bold },
  city: { gap: 4, paddingHorizontal: 10, flexShrink: 1 },
  word: { fontSize: 14, lineHeight: 21, fontFamily: font.regular, flexShrink: 1 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center', ...shadow },
  busy: { alignSelf: 'flex-start', minHeight: 44, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  busyT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, flexShrink: 1 },
});
