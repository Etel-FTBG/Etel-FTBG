import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { HubSession } from '../hub/session';
import ProfileCard from './ProfileCard';
import UpdateStatus from './UpdateStatus';

export default function AccountTab({ session, refreshKey }: { session: HubSession; refreshKey: number }) {
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 12 }]}>
      <Text style={[styles.title, { color: p.text }]}>Account</Text>
      <ProfileCard key={refreshKey} session={session} />
      <UpdateStatus />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  title: { fontSize: 24, lineHeight: 36, marginBottom: 10, fontFamily: font.bold },
});
