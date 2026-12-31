import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, Vibration, View } from 'react-native';
import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, translate, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import { useSession } from '../hub/session';
import { closeApp, useWebHost } from '../hub/webHost';
import { isOnline, subscribeConnectivity } from '../net/connectivity';
import { ringForRide } from '../notifications/registerPush';
import { wasRung } from '../notifications/alertRules';
import { askPerm } from '../permissions/permissions';
import { success } from '../utils/haptics';
import { NearbyRideRequest } from '../types/ride';
import { goOfflineOnce, goOnlineOnce } from '../driver/homeActions';
import { birr, busyNames, WebPage } from '../driver/homeLogic';
import { nativeDriver } from '../driver/nativeDriver';
import { useDriverHome } from '../driver/useDriverHome';
import DriverTabs from '../driver/DriverTabs';
import HomeMap, { MapTarget } from '../driver/HomeMap';
import HomeSheet from '../driver/HomeSheet';
import HomeTop from '../driver/HomeTop';
import { BusyAreas, DriverMenu, MenuItem } from '../driver/HomeWindows';
import { phoneSetupDue } from './PhoneReadyScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'DriverHome'>;

function ring(r: NearbyRideRequest) {
  const id = Number(r.id);
  if (wasRung(id)) return;
  Vibration.vibrate([0, 500, 250, 500]);
  const price = Number(r.rider_offer) > 0 ? r.rider_offer : r.fare_final || r.fare_estimate;
  ringForRide(id, `${translate('New ride')}, ETB ${birr(price)}`, `${(Number(r.distance_from_driver_km) || 0).toFixed(1)} ${translate('km')} ${translate('to pickup')}`);
}

// The native Driver Home (approved picture ND1). Everything that is not native yet opens its page in the web Driver, and "back" returns here.
export default function DriverHomeScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { p, toggle, mode } = useTheme();
  const { lang } = useLanguage();
  const session = useSession();
  const shown = useIsFocused();
  const host = useWebHost();
  const { data, refresh, during } = useDriverHome(session?.id || 0, shown, ring);
  const [net, setNet] = useState(isOnline());
  useEffect(() => subscribeConnectivity(setNet), []);
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);
  const [areas, setAreas] = useState(false);
  const [target, setTarget] = useState<MapTarget | null>(null);
  const [sheetH, setSheetH] = useState(320);

  const openPage = useCallback((page: WebPage) => navigation.navigate('WebApp', { appKey: 'driver', skipSetup: true, page }), [navigation]);

  // The web Driver page must not run beside the native Driver.
  useEffect(() => {
    if (shown && host.active !== 'driver' && host.opened.includes('driver')) closeApp('driver');
  }, [shown, host]);

  // Opened by an alert or after a restart in a trip: go on to the ride, this Home stays below it.
  const open = route.params?.open;
  useEffect(() => {
    if (!open) return;
    navigation.setParams({ open: undefined });
    openPage('requests');
  }, [open, navigation, openPage]);

  useEffect(() => {
    if (open) return;
    let live = true;
    phoneSetupDue().then((due) => { if (live && due) navigation.navigate('PhoneReady'); }).catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  // The owner switched the native Driver off, or the person signed out: leave at the next look.
  const allowed = !!session && nativeDriver.isOn();
  useEffect(() => {
    if (allowed || !shown) return;
    if (session) navigation.replace('WebApp', { appKey: 'driver', skipSetup: true });
    else navigation.navigate('Hub', undefined, { pop: true });
  }, [allowed, shown, session, navigation]);

  const write = async (fail: string, run: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await during(run);
      success();
    } catch (e) {
      Alert.alert(fail, e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const goOnline = () => write('Could not go online', goOnlineOnce);
  const goOffline = () =>
    Alert.alert('Go offline?', 'New rides stop until you go online again.', [
      { text: 'Stay online', style: 'cancel' },
      { text: 'Go offline', onPress: () => write('Could not go offline', goOfflineOnce) },
    ]);
  const allow = async () => {
    await askPerm('location').catch(() => {});
    refresh();
  };
  const locate = async () => {
    const l = data.mayRead ? await Location.getLastKnownPositionAsync().catch(() => null) : null;
    const at = l ? { lat: l.coords.latitude, lng: l.coords.longitude } : data.place;
    if (at) setTarget((was) => ({ at, n: (was?.n || 0) + 1 }));
    else allow();
  };

  const items: MenuItem[] = [
    { icon: 'refresh', label: 'Refresh', onPress: refresh },
    { icon: 'locate-outline', label: 'Show my place on the map', onPress: locate },
    { icon: 'phone-portrait-outline', label: 'Get this phone ready', onPress: () => navigation.navigate('PhoneReady') },
    { icon: mode === 'dark' ? 'sunny-outline' : 'moon-outline', label: mode === 'dark' ? 'Light colours' : 'Dark colours', onPress: toggle },
    { icon: 'globe-outline', label: 'Open the web Driver', onPress: () => openPage('requests') },
    { icon: 'help-circle-outline', label: 'Help', onPress: () => navigation.navigate('Help') },
    { icon: 'grid-outline', label: 'All ETEL apps', onPress: () => navigation.navigate('Hub', undefined, { pop: true }) },
  ];
  if (data.state === 'online') items.push({ icon: 'power', label: 'Go offline', onPress: goOffline });

  const top = Math.max(insets.top, 24) + (net ? 8 : 48); // below the "No connection" line
  if (!allowed) return <View style={[styles.root, { backgroundColor: p.bg }]} />;
  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={styles.root}>
        <HomeMap place={data.place} mayRead={data.mayRead === true} hexes={data.hexes} size={data.hexSize} top={top + 52} bottom={sheetH - 20} target={target} />
        <HomeTop top={top} state={data.state} city={lang === 'am' ? data.cityAm : data.city} busy={busyNames(data.areas)} onMenu={() => setMenu(true)} onBusy={() => setAreas(true)} />
        <View onLayout={(e) => setSheetH(Math.round(e.nativeEvent.layout.height))} style={[styles.sheet, { backgroundColor: p.surface, maxHeight: Math.round(height * 0.68) }]}>
          <View style={[styles.grab, { backgroundColor: p.border }]} />
          <ScrollView contentContainerStyle={styles.pad} showsVerticalScrollIndicator={false}>
            <HomeSheet data={data} busy={busy} onOnline={goOnline} onOffline={goOffline} onAreas={() => setAreas(true)} onAllow={allow} onRetry={refresh} onPage={openPage} />
          </ScrollView>
        </View>
      </View>
      <DriverTabs onPage={openPage} />
      {menu ? <DriverMenu items={items} onClose={() => setMenu(false)} /> : null}
      {areas ? <BusyAreas areas={data.areas} surge={data.surge} onClose={() => setAreas(false)} onShow={(a) => setTarget((was) => ({ at: { lat: a.lat, lng: a.lng }, n: (was?.n || 0) + 1 }))} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, elevation: 12, shadowColor: '#061230', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: -6 } },
  grab: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  pad: { paddingHorizontal: 18, paddingBottom: 14 },
});
