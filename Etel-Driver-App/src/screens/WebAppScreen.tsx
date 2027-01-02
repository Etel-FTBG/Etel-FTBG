import React, { useEffect, useRef, useState } from 'react';
import { Animated, AppState, BackHandler, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { RootStackParamList } from '../navigation/types';
import { HUB_APPS } from '../hub/apps';
import { prepareAdmin, setAdminSeed } from '../hub/adminOpen';
import { authenticate, isLockSupported } from '../security/appLock';
import { boot } from '../api/client';
import { activateApp, deactivateApp, hostGoBack, hostReload, hostRun, useWebHost } from '../hub/webHost';
import { useTheme } from '../theme/ThemeContext';
import { appGps, setWebDriverForeground } from '../location/backgroundLocationTask';
import { setDriverPageOnScreen } from '../notifications/alertRules';
import { refreshHubConfig } from '../hub/appConfig';
import { phoneSetupDue } from './PhoneReadyScreen';
import { nativeDriver } from '../driver/nativeDriver';
import { nativeCourier } from '../courier/nativeCourier';
import { pageScript } from '../driver/homeLogic';
import { phoneState } from '../driver/phoneState';
import { appTitle } from '../hub/hubContent';
import { useSession } from '../hub/session';
import { tap } from '../utils/haptics';
import AppTileIcon from '../components/AppTileIcon';
import AppSwitcher from '../components/AppSwitcher';
import LightStatusIcons from '../components/LightStatusIcons';

type Props = NativeStackScreenProps<RootStackParamList, 'WebApp'>;

export default function WebAppScreen({ route, navigation }: Props) {
  const app = HUB_APPS.find((a) => a.key === route.params.appKey) || HUB_APPS[0];
  const { p } = useTheme();
  const { lang } = useLanguage();
  const session = useSession();
  const [switching, setSwitching] = useState(false);
  const insets = useSafeAreaInsets();
  const host = useWebHost();
  const page = host.pages[app.key] || { loading: true, failed: false, canGoBack: false };
  // The app draws edge to edge, so the bar must clear the status bar and the page must stop above the system navigation bar.
  const barTop = Math.max(insets.top, 24) + 4;
  const [barBottom, setBarBottom] = useState(barTop + 54);
  // The Reload button spins until the page has finished loading again.
  const [reloading, setReloading] = useState(false);
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!reloading) return;
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reloading, spin]);
  useEffect(() => {
    if (!page.loading) setReloading(false);
  }, [page.loading]);
  const reload = () => {
    setReloading(true);
    hostReload(app.key);
    setTimeout(() => setReloading(false), 8000);
  };

  // ETEL Admin: a fingerprint instead of a password (hub/adminOpen.ts). The page is shown after the answer.
  const unlockFirst = app.key === 'admin' && !route.params.url && session?.role === 'admin';
  const [adminStart, setAdminStart] = useState<{ url?: string } | null>(null);
  useEffect(() => {
    if (!unlockFirst) return;
    let live = true;
    const site = app.url.replace(/\/admin\.html.*$/, '');
    prepareAdmin({ canLock: isLockSupported, unlock: authenticate, session: () => boot('admin_app_session', {}), site, now: Date.now }).then((r) => {
      setAdminSeed(r.seed);
      if (live) setAdminStart({ url: r.url });
    });
    return () => {
      live = false;
      setAdminStart(null);
    };
  }, [app.key, unlockFirst]);
  const waiting = unlockFirst && !adminStart;
  const startUrl = unlockFirst ? adminStart?.url : route.params.url;

  // The page itself lives in WebHost; this screen shows it below the bar and hands it back when you leave.
  useEffect(() => {
    if (waiting) return;
    activateApp(app.key, barBottom, startUrl);
    return () => deactivateApp(app.key);
  }, [app.key, barBottom, startUrl, waiting]);

  // Android back button: go back inside the web app first, then leave to the hub.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (page.canGoBack) {
        hostGoBack(app.key);
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [page.canGoBack, app.key]);

  // While the web Driver app is on screen it reports the position itself; the native location task stays quiet (see backgroundLocationTask.ts).
  useEffect(() => {
    if (app.key !== 'driver') return;
    phoneState.tell('web').catch(() => {});
    setWebDriverForeground(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', (st) => setWebDriverForeground(st === 'active'));
    return () => {
      sub.remove();
      setWebDriverForeground(false);
    };
  }, [app.key]);

  // The page rings by itself while it is on screen, so a new-ride alert stays quiet then (notifications/alertRules.ts).
  useEffect(() => {
    if (app.key !== 'driver' || page.loading || page.failed) return;
    setDriverPageOnScreen(AppState.currentState === 'active');
    const sub = AppState.addEventListener('change', (st) => setDriverPageOnScreen(st === 'active'));
    return () => {
      sub.remove();
      setDriverPageOnScreen(false);
    };
  }, [app.key, page.loading, page.failed]);

  // A tab of the native Driver opens its page here (Offers, Money, ...).
  useEffect(() => {
    if (app.key === 'driver' && route.params.page && !page.loading && !page.failed) hostRun('driver', pageScript(route.params.page));
  }, [app.key, route.params.page, page.loading, page.failed]);

  // Drivers with "App GPS" on see "Get this phone ready" first when something is missing.
  useEffect(() => {
    if (app.key !== 'driver') return;
    let live = true;
    (async () => {
      await refreshHubConfig();
      if (!appGps.isOn() || route.params.skipSetup) return;
      if ((await phoneSetupDue()) && live) navigation.replace('PhoneReady');
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [app.key]);

  return (
    <View style={[styles.root, { backgroundColor: p.bg, paddingBottom: insets.bottom }]}>
      <LightStatusIcons />
      <View
        onLayout={(e) => setBarBottom(Math.round(e.nativeEvent.layout.y + e.nativeEvent.layout.height))}
        style={[styles.bar, { backgroundColor: p.navy, borderBottomColor: p.goldFill, paddingTop: barTop }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.barBtn} accessibilityRole="button" accessibilityLabel="Back to ETEL">
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </Pressable>
        <AppTileIcon app={app} size={36} />
        <Text style={styles.title} numberOfLines={1}>{route.params.title || appTitle(app, lang)}</Text>
        <Pressable onPress={reload} style={styles.barBtn} accessibilityRole="button" accessibilityLabel="Reload">
          <Animated.View style={{ transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
            <Ionicons name="refresh" size={22} color="#FFFFFF" />
          </Animated.View>
        </Pressable>
        {session ? (
          <Pressable onPress={() => { tap(); setSwitching(true); }} style={styles.barBtn} accessibilityRole="button" accessibilityLabel="Switch app">
            <Ionicons name="grid" size={20} color="#FFFFFF" />
          </Pressable>
        ) : null}
      </View>
      {switching && session ? (
        <AppSwitcher
          userId={session.id}
          role={session.role}
          current={app.key}
          onClose={() => setSwitching(false)}
          onPick={(a) => {
            setSwitching(false);
            // The screen stays: the page left behind stays alive in WebHost and opens again without a reload.
            if (a.key === 'driver' && nativeDriver.isOn()) navigation.navigate('DriverHome', undefined, { pop: true });
            else if (a.key === 'courier' && nativeCourier.isOn()) navigation.navigate('CourierHome', undefined, { pop: true });
            else if (a.key !== app.key || route.params.url) navigation.setParams({ appKey: a.key, url: undefined, title: undefined, page: undefined });
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8, paddingHorizontal: 12, borderBottomWidth: 2 },
  barBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.10)', alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, color: '#FFFFFF', fontSize: 18, lineHeight: 27, fontFamily: font.bold },
});
