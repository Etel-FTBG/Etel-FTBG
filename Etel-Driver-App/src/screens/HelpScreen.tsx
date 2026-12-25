import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, Linking } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { supportContacts } from '../hub/hubContent';
import { useHubConfig } from '../hub/appConfig';
import { RootStackParamList } from '../navigation/types';
import { supMeta } from '../api/support';
import { HELP_TOPICS, unreadText } from '../support/supportLogic';
import { useSession } from '../hub/session';
import { checkForUpdate, useUpdaterState } from '../updates/updater';
import { Card, Label, Row, ScreenHeader } from '../components/Rows';

// Help (approved picture A10). The contacts (phone, Telegram, email) are the ones the owner types in Admin > ETEL app > Names, icons and texts.
// Until the owner sets them, no contact is shown (nothing is invented). The common questions start a support request.
export default function HelpScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const { p } = useTheme();
  const insets = useSafeAreaInsets();
  const [unread, setUnread] = useState(0);
  const session = useSession();
  const { phase } = useUpdaterState();
  useEffect(() => {
    if (!session) return;
    const load = () => supMeta().then((m) => setUnread(m.unread)).catch(() => {});
    load();
    return navigation.addListener('focus', load);          // coming back from the support screens refreshes the count
  }, [navigation, session]);
  useHubConfig(!!session, 0);                    // loads the owner's texts and draws this screen again when they arrive
  const c = supportContacts();
  const open = (url: string) => () => { Linking.openURL(url).catch(() => {}); };
  const pushed = route.name === 'Help';          // opened from the sign-in page: it needs its own back button (the tab has none)

  return (
    <ScrollView style={{ backgroundColor: p.bg }} contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 12 }]}>
      <ScreenHeader title="Help" sub={c.phone ? 'Write to us or call' : undefined} onBack={pushed ? () => navigation.goBack() : undefined} />

      <Card>
        {session ? (
          <Row icon="chatbubble-ellipses-outline" title="Support requests" sub={translate('Write to us and follow the answer') + unreadText(unread)} onPress={() => navigation.navigate('Support')} />
        ) : null}
        {c.phone ? <Row icon="call-outline" title="Call ETEL" sub={c.phone} onPress={open('tel:' + c.phone.replace(/[^+0-9]/g, ''))} /> : null}
        {c.telegram ? <Row icon="paper-plane-outline" title="Telegram" sub="Chat with support" onPress={open(c.telegram)} /> : null}
        {c.email ? <Row icon="mail-outline" title="Email" sub={c.email} onPress={open('mailto:' + c.email)} /> : null}
      </Card>
      {!session ? <Text style={[styles.note, { color: p.textSecondary }]}>Sign in to write to ETEL support.</Text> : null}
      {session && !c.phone && !c.telegram && !c.email ? <Text style={[styles.note, { color: p.textSecondary }]}>Write a request above. ETEL support answers here in the app.</Text> : null}

      {session ? (
        <View>
          <Label>Common questions</Label>
          <Card>
            {HELP_TOPICS.map((q) => (
              <Row key={q.key} icon={q.icon} title={q.title} onPress={() => navigation.navigate('Support', { topic: q.key })} />
            ))}
          </Card>
        </View>
      ) : null}

      <Label>This app</Label>
      <Card>
        <Row icon="download-outline" title="Check for updates" onPress={() => { checkForUpdate(); }}
          sub={phase === 'current' ? 'You have the newest version' : phase === 'checking' ? 'Checking for updates' : undefined} />
      </Card>

      <Label>Emergency</Label>
      <Text style={[styles.note, { color: p.textSecondary }]}>
        For an emergency during a trip, use the SOS button in ETEL Ride or ETEL Driver. It alerts ETEL support with your location.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  note: { fontSize: 14, lineHeight: 21, marginTop: 6, fontFamily: font.regular },
});
