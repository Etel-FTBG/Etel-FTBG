import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { supportContacts } from '../hub/hubContent';
import { useHubConfig } from '../hub/appConfig';
import { RootStackParamList } from '../navigation/types';
import { supMeta } from '../api/support';
import { unreadText } from '../support/supportLogic';
import { useSession } from '../hub/session';

// The support contacts (phone, Telegram, email) are the ones the owner types in Admin > ETEL app > Names, icons and texts. Until the owner sets
// them, this screen shows no contact (nothing is invented).
export default function HelpScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [unread, setUnread] = useState(0);
  const { p } = useTheme();
  const session = useSession();
  useEffect(() => {
    if (!session) return;
    const load = () => supMeta().then((m) => setUnread(m.unread)).catch(() => {});
    load();
    return navigation.addListener('focus', load);          // coming back from the support screens refreshes the count
  }, [navigation, session]);
  useHubConfig(!!session, 0);                    // loads the owner's texts and draws this screen again when they arrive
  const c = supportContacts();
  const rows: { icon: string; label: string; url: string }[] = [];
  if (c.phone) rows.push({ icon: 'Call', label: c.phone, url: 'tel:' + c.phone.replace(/[^+0-9]/g, '') });
  if (c.telegram) rows.push({ icon: 'Telegram', label: c.telegram.replace('https://t.me/', '@'), url: c.telegram });
  if (c.email) rows.push({ icon: 'Email', label: c.email, url: 'mailto:' + c.email });
  return (
    <ScrollView style={[styles.container, { backgroundColor: p.bg }]} contentContainerStyle={styles.content}>
      <Text style={[styles.title, { color: p.text }]}>Help & Support</Text>

      <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Text style={[styles.cardTitle, { color: p.goldStrong }]}>Emergency</Text>
        <Text style={[styles.cardBody, { color: p.textSecondary }]}>
          For an emergency during a trip, use the SOS button in ETEL Ride or ETEL Driver. It alerts ETEL support with your location.
        </Text>
      </View>

      {session ? (
        <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
          <Text style={[styles.cardTitle, { color: p.goldStrong }]}>Message ETEL support</Text>
          <Text style={[styles.cardBody, { color: p.textSecondary }]}>Write a request in the app and read the answer here. Staff see it in the Support desk.</Text>
          <Pressable onPress={() => navigation.navigate('Support')} accessibilityRole="button" accessibilityLabel="Open support requests" style={[styles.contact, { borderTopColor: p.border }]}>
            <Text style={[styles.contactKind, { color: p.goldStrong }]}>{'My requests' + unreadText(unread)}</Text>
            <Text style={[styles.contactVal, { color: p.text }]}>Open</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
        <Text style={[styles.cardTitle, { color: p.goldStrong }]}>Account issues</Text>
        {rows.length ? (
          <>
            <Text style={[styles.cardBody, { color: p.textSecondary }]}>For account, payout or document issues, contact ETEL support:</Text>
            {rows.map((r) => (
              <Pressable key={r.icon} onPress={() => Linking.openURL(r.url).catch(() => {})} accessibilityRole="link" accessibilityLabel={r.icon + ' ' + r.label} style={[styles.contact, { borderTopColor: p.border }]}>
                <Text style={[styles.contactKind, { color: p.goldStrong }]}>{r.icon}</Text>
                <Text style={[styles.contactVal, { color: p.text }]}>{r.label}</Text>
              </Pressable>
            ))}
          </>
        ) : (
          <Text style={[styles.cardBody, { color: p.textSecondary }]}>
            {session ? 'Write a request above. ETEL support answers here in the app.' : 'Sign in to write to ETEL support.'}
          </Text>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingTop: 56, paddingHorizontal: 16, paddingBottom: 40 },
  title: { fontSize: 24, lineHeight: 36, marginBottom: 14, fontFamily: font.bold },
  card: { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 12 },
  cardTitle: { fontSize: 15, lineHeight: 23, marginBottom: 6, fontFamily: font.bold },
  cardBody: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  contact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, minHeight: 44, paddingVertical: 12, marginTop: 8 },
  contactKind: { fontSize: 14, fontFamily: font.bold },
  contactVal: { fontSize: 14, fontFamily: font.regular },
});
