import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert as RNAlert, BackHandler, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { RootStackParamList } from '../navigation/types';
import { HUB_APPS, HubApp, hubVisible } from '../hub/apps';
import { useHubConfig } from '../hub/appConfig';
import { homeApps, liveLines, showOnlineCard } from '../hub/home';
import { goOfflineEverywhere, goOnlineEverywhere, goOnlinePreview } from '../hub/masterOnline';
import HubBanner from '../components/HubBanner';
import SlideToConfirm from '../components/SlideToConfirm';
import AppUpdateCard from '../components/AppUpdateCard';
import SignedOutHome from '../components/SignedOutHome';
import CompaniesCard from '../components/CompaniesCard';
import TabBar, { Tab } from '../components/TabBar';
import HomeHeader from '../components/HomeHeader';
import HomeHero from '../components/HomeHero';
import AppsGrid from '../components/AppsGrid';
import AccountTab from '../components/AccountTab';
import HelpScreen from './HelpScreen';
import { success, tap } from '../utils/haptics';
import { isOnline, subscribeOnline } from '../online/onlineState';
import { getCounts, refreshCounts, subscribeCounts } from '../online/liveCounts';
import { canGoOnline, canOpen, useSession } from '../hub/session';
import { checkForUpdate } from '../updates/updater';
import { useMemberships } from '../hub/memberships';

type Props = NativeStackScreenProps<RootStackParamList, 'Hub'>;

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function HubScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { p } = useTheme();
  const [online, setOnline] = useState(isOnline());
  const [busy, setBusy] = useState(false);
  const [where, setWhere] = useState<string[]>([]);
  const session = useSession();
  const working = canGoOnline(session?.role);
  useEffect(() => subscribeOnline(setOnline), []);

  // Home, Help and Account. Android's back button goes to Home first.
  const [tab, setTab] = useState<Tab>('home');
  useEffect(() => setTab('home'), [session?.id]);
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (tab !== 'home') {
          setTab('home');
          return true;
        }
        return false;
      });
      return () => sub.remove();
    }, [tab])
  );

  // The green line uses the same server counts as the golden light (hub_counts). Asked again while this screen is in front.
  const [counts, setCounts] = useState(getCounts());
  useEffect(() => subscribeCounts(setCounts), []);
  useFocusEffect(
    useCallback(() => {
      if (!session?.id) return;
      const ask = () => refreshCounts(true).then(setCounts);
      ask();
      const timer = setInterval(ask, 30000);
      return () => clearInterval(timer);
    }, [session?.id])
  );

  // Pull to refresh: reloads the companies and settings (new key = fresh fetch) and looks for a new app version.
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const mem = useMemberships(session?.id, refreshKey);
  useHubConfig(!!session, refreshKey); // the owner's show / hide choices (Admin > ETEL app); draws the hub again when they arrive
  const refresh = useCallback(async () => {
    if (refreshing) return;
    tap();
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    try {
      await Promise.all([checkForUpdate(), refreshCounts(true), new Promise((r) => setTimeout(r, 700))]);
    } finally {
      setRefreshing(false);
    }
  }, [refreshing]);

  async function goOnline() {
    if (!working) {
      goOnlinePreview();
      success();
      return;
    }
    setBusy(true);
    try {
      setWhere(await goOnlineEverywhere());
      success();
    } catch (e) {
      RNAlert.alert(translate('Could not go online'), e instanceof Error ? translate(e.message) : translate('Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function goOffline() {
    setBusy(true);
    try {
      await goOfflineEverywhere();
      setWhere([]);
    } catch (e) {
      RNAlert.alert(translate('Could not go offline'), e instanceof Error ? translate(e.message) : translate('Please try again.'));
    } finally {
      setBusy(false);
    }
  }

  function open(a: HubApp) {
    if (a.status !== 'live') return;
    if (a.key !== 'id' && !session) {
      RNAlert.alert(translate('Sign in first'), translate('Sign in with your EtelID above to open this app.'));
      return;
    }
    if (!a.membership && !canOpen(a.key, session?.role)) {
      RNAlert.alert(translate('Not for your account'), translate('This app is for a different role. Your EtelID opens the apps that match your role.'));
      return;
    }
    tap();
    navigation.navigate('WebApp', { appKey: a.key });
  }

  const byKey = (key: string) => HUB_APPS.find((a) => a.key === key);

  if (!session) return <SignedOutHome refreshing={refreshing} onRefresh={refresh} />;

  const ride = byKey('ride');
  const canRide = !!ride && ride.status === 'live' && hubVisible(ride, session.role) && canOpen('ride', session.role);
  const onlineCard = showOnlineCard(session.role, online) ? (
      <View style={[styles.card, { backgroundColor: online ? p.okBg : p.surface, borderColor: online ? p.ok : p.border }]}>
        <View style={styles.cardHead}>
          <View style={[styles.dot, { backgroundColor: online ? p.ok : p.textMuted }]} />
          <Text style={[styles.cardTitle, { color: p.text }]}>{online ? 'You are online' : working ? 'Go online everywhere' : 'Try going online'}</Text>
        </View>
        <Text style={[styles.cardSub, { color: p.textSecondary }]}>
          {!working
            ? online
              ? 'The golden light shows while you use other apps, with your real counts (your own trips and orders).'
              : 'Your account is not a driver, courier or service giver, so the golden light counts only your own live trip and your orders on the way.'
            : online
              ? where.length
                ? translate('Online in: ') + where.map((w) => translate(w)).join(', ')
                : 'The golden ETEL light shows while you use other apps.'
              : 'One slide puts you online in every ETEL company you belong to.'}
        </Text>
        <View style={styles.slider}>
          {busy ? (
            <ActivityIndicator color={p.gold} />
          ) : online ? (
            <SlideToConfirm
              key="offline"
              label={translate('Slide to go offline')}
              onConfirm={goOffline}
              trackColor={'rgba(229,72,77,0.22)'}
              thumbColor={'#E5484D'}
              textColor={p.text}
            />
          ) : (
            <SlideToConfirm
              key="online"
              label={translate('Slide to go online')}
              onConfirm={goOnline}
              trackColor={p.surfaceAlt}
              thumbColor={p.gold}
              textColor={p.text}
            />
          )}
        </View>
      </View>
  ) : null;

  const openApp = (key: string) => {
    const a = byKey(key);
    if (a && a.status === 'live' && hubVisible(a, session.role)) open(a);
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={styles.root}>
        {tab === 'help' ? (
          <HelpScreen />
        ) : tab === 'account' ? (
          <AccountTab session={session} refreshKey={refreshKey} />
        ) : (
          <ScrollView
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={p.gold} colors={[p.gold]} progressBackgroundColor={p.surface} />}
            contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 8 }]}>
            <HomeHeader session={session} />
            <AppUpdateCard />
            {working ? (
              <>
                {onlineCard}
                <CompaniesCard key={refreshKey} role={session.role} />
              </>
            ) : (
              <HomeHero canRide={canRide} lines={liveLines(counts)} onOpen={openApp} />
            )}
            <HubBanner onOpenApp={openApp} />
            <AppsGrid apps={homeApps(session.role, mem)} onOpen={open} />
            {working ? null : onlineCard}
          </ScrollView>
        )}
      </View>
      <TabBar tab={tab} onTab={setTab} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, marginBottom: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
  cardTitle: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  cardSub: { marginTop: 6, marginBottom: 14, lineHeight: 20, fontSize: 13, fontFamily: font.regular },
  slider: { minHeight: 60, justifyContent: 'center' },
});
