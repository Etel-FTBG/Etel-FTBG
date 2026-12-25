import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { textFor } from '../hub/hubContent';
import { HubSession, ROLE_LABEL } from '../hub/session';
import { tap } from '../utils/haptics';

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

// The first letter, "Good morning, <first name>", the account's role, and the language switch.
export default function HomeHeader({ session }: { session: HubSession }) {
  const { p } = useTheme();
  const { lang, toggle, t } = useLanguage();
  const name = (session.name || '').trim().split(/\s+/)[0] || '';
  const hello = textFor('welcome_title', lang) || t(greeting()) + (name ? (lang === 'am' ? '፣ ' : ', ') + name : '');
  const role = t(ROLE_LABEL[session.role] || session.role) + (session.etelId ? ' · ' + t('Etel-ID linked') : '');
  return (
    <View style={styles.row}>
      <View style={[styles.avatar, { backgroundColor: p.navy, borderColor: p.goldFill }]}>
        <Text style={[styles.initial, { color: p.goldFill }]}>{(name || '?').charAt(0).toUpperCase()}</Text>
      </View>
      <View style={styles.who}>
        <Text style={[styles.hello, { color: p.text }]}>{hello}</Text>
        <Text style={[styles.role, { color: p.textSecondary }]}>{role}</Text>
      </View>
      <Pressable onPress={() => { tap(); toggle(); }} style={[styles.lang, { backgroundColor: p.surface, borderColor: p.border }]} accessibilityRole="button" accessibilityLabel="English or Amharic">
        <Ionicons name="globe-outline" size={16} color={p.text} />
        <Text style={[styles.langText, { color: p.text }]}>{lang === 'am' ? 'አማ' : 'EN'}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  initial: { fontSize: 18, fontFamily: font.bold },
  who: { flex: 1 },
  hello: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  role: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  lang: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, borderRadius: 22, borderWidth: 1 },
  langText: { fontSize: 14, fontFamily: font.bold },
});
