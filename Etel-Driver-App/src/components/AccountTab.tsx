import React from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { HubSession } from '../hub/session';
import { tap } from '../utils/haptics';
import ProfileCard from './ProfileCard';
import UpdateStatus from './UpdateStatus';

// The settings that were on the home page, plus dark mode. The new Account look comes in step E6.
export default function AccountTab({ session, refreshKey }: { session: HubSession; refreshKey: number }) {
  const { p, mode, toggle } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 12 }]}>
      <Text style={[styles.title, { color: p.text }]}>Account</Text>
      <ProfileCard key={refreshKey} session={session} />
      <View style={[styles.row, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Ionicons name="moon-outline" size={20} color={p.gold} />
        <Text style={[styles.label, { color: p.text }]}>Dark mode</Text>
        <Switch value={mode === 'dark'} onValueChange={() => { tap(); toggle(); }} trackColor={{ false: p.border, true: p.ok }} thumbColor="#FFFFFF" accessibilityLabel={translate('Dark mode')} />
      </View>
      <UpdateStatus />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  title: { fontSize: 24, lineHeight: 36, marginBottom: 10, fontFamily: font.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderWidth: 1, borderRadius: 16, paddingHorizontal: 14 },
  label: { flex: 1, fontSize: 15, lineHeight: 23, fontFamily: font.regular },
});
