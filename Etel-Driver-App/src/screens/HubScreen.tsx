import React, { useCallback, useEffect, useState } from 'react';
import { Alert as RNAlert, BackHandler, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import { HUB_APPS, HubApp, hubVisible } from '../hub/apps';
import { useHubConfig } from '../hub/appConfig';
import { homeApps, liveLines, showOnlineCard } from '../hub/home';
import { joinCards } from '../hub/join';
import { goOfflineEverywhere, goOnlineEverywhere, goOnlinePreview } from '../hub/masterOnline';
import HubBanner from '../components/HubBanner';
import WorkCard from '../components/WorkCard';
import AppUpdateCard from '../components/AppUpdateCard';
import PermissionReminder from '../components/PermissionReminder';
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
import { getCounts, hasCounts, refreshCounts, subscribeCounts } from '../online/liveCounts';
import { canGoOnline, canOpen, useSession } from '../hub/session';
import { checkForUpdate } from '../updates/updater';
import { nativeDriver } from '../driver/nativeDriver';
import { nativeCourier } from '../courier/nativeCourier';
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

  // The green line and the card of people who work use the same server counts as the golden light (hub_counts). Asked again while this screen is in front.
  const [counts, setCounts] = useState(getCounts());
  const [countsKnown, setCountsKnown] = useState(hasCounts());
  useEffect(() => subscribeCounts(setCounts), []);
  useFocusEffect(
    useCallback(() => {
      if (!session?.id) return;
      const ask = () => refreshCounts(true).then((c) => {
        setCounts(c);
        setCountsKnown(hasCounts());
      });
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
    if (a.key === 'driver' && nativeDriver.isOn()) navigation.navigate('DriverHome');
    else if (a.key === 'courier' && nativeCourier.isOn()) navigation.navigate('CourierHome');
    else navigation.navigate('WebApp', { appKey: a.key });
  }

  // A "Become ..." card: the registration form, shown inside the app. The person can move between jobs on that page, so the bar names the page.
  function openJoin(a: HubApp) {
    tap();
    navigation.navigate('WebApp', { appKey: 'customer', url: a.url, title: 'Work with ETEL' });
  }

  const byKey = (key: string) => HUB_APPS.find((a) => a.key === key);

  if (!session) return <SignedOutHome refreshing={refreshing} onRefresh={refresh} />;

  const ride = byKey('ride');
  const canRide = !!ride && ride.status === 'live' && hubVisible(ride, session.role) && canOpen('ride', session.role);
  const onlineCard = showOnlineCard(session.role, online) ? (
    <WorkCard working={working} online={online} busy={busy} where={where} counts={countsKnown ? counts : null} onOnline={goOnline} onOffline={goOffline} />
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
            <PermissionReminder />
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
            <AppsGrid title="Work with ETEL" apps={joinCards(session.role, mem)} onOpen={openJoin} />
            {working ? null : onlineCard}
          </ScrollView>
        )}
      </View>
      <TabBar tab={tab} onTab={setTab} />
      {/* Keeps the phone's status bar clear: a page scrolls under it otherwise. */}
      <View pointerEvents="none" style={[styles.strip, { height: Math.max(insets.top, 24), backgroundColor: p.bg }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  strip: { position: 'absolute', top: 0, left: 0, right: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 24 },
});
