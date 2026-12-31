import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, ScrollView, StyleSheet, useWindowDimensions, Vibration, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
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
import { triggerSos } from '../api/extras';
import { askPerm } from '../permissions/permissions';
import { success } from '../utils/haptics';
import { NearbyRideRequest } from '../types/ride';
import { goOfflineOnce, goOnlineOnce } from '../driver/homeActions';
import { birr, busyNames, WebPage } from '../driver/homeLogic';
import { askPrice, awayFrom, MapApp, mapUrl } from '../driver/rideLogic';
import { nativeDriver } from '../driver/nativeDriver';
import { useRideFlow } from '../driver/useRideFlow';
import { Place, useDriverHome } from '../driver/useDriverHome';
import DriverTabs from '../driver/DriverTabs';
import HomeMap, { MapTarget, MapWay } from '../driver/HomeMap';
import HomeSheet from '../driver/HomeSheet';
import HomeTop from '../driver/HomeTop';
import PickupSheet from '../driver/PickupSheet';
import RequestSheet from '../driver/RequestSheet';
import RideTop from '../driver/RideTop';
import { BusyAreas, DriverMenu, MapChoice, MenuItem } from '../driver/HomeWindows';
import { phoneSetupDue } from './PhoneReadyScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'DriverHome'>;

function ring(r: NearbyRideRequest) {
  const id = Number(r.id);
  if (wasRung(id)) return;
  Vibration.vibrate([0, 500, 250, 500]);
  ringForRide(id, `${translate('New ride')}, ETB ${birr(askPrice(r))}`, `${(Number(r.distance_from_driver_km) || 0).toFixed(1)} ${translate('km')} ${translate('to pickup')}`);
}

const MAP_APP_KEY = 'etel_nav_app';
const spot = (lat: unknown, lng: unknown): Place | null => (Number(lat) && Number(lng) ? { lat: Number(lat), lng: Number(lng) } : null);

// The native Driver Home (approved picture ND1), and on the same map the new ride, going to pickup and the PIN (ND2, ND3).
// Everything that is not native yet opens its page in the web Driver, and "back" returns here.
export default function DriverHomeScreen({ navigation, route }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { p, toggle, mode } = useTheme();
  const { lang, t } = useLanguage();
  const session = useSession();
  const shown = useIsFocused();
  const host = useWebHost();
  const home = useDriverHome(session?.id || 0, shown, ring);
  const { data, refresh, during } = home;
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
  const [maps, setMaps] = useState(false);
  const [asking, setAsking] = useState(false); // "Go offline?" is open: a new ride must not open under it
  const flow = useRideFlow(home, shown, busy || menu || areas || asking, openPage);
  const open = route.params?.open;
  const want = route.params?.ride || 0;
  useEffect(() => {
    if (!open) return;
    navigation.setParams({ open: undefined, ride: undefined });
    flow.openFrom(open, want);
  }, [open, want, navigation]);
  const backRef = useRef(flow.back);
  backRef.current = flow.back;
  useEffect(() => {
    if (!shown) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => backRef.current());
    return () => sub.remove();
  }, [shown]);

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
  const goOffline = () => {
    setAsking(true);
    Alert.alert('Go offline?', 'New rides stop until you go online again.', [
      { text: 'Stay online', style: 'cancel', onPress: () => setAsking(false) },
      { text: 'Go offline', onPress: () => { setAsking(false); write('Could not go offline', goOfflineOnce); } },
    ], { cancelable: true, onDismiss: () => setAsking(false) });
  };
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

  // Going to pickup: call, message, the map app, SOS.
  const trip = data.ride;
  const pickup = trip ? spot(trip.pickup_lat, trip.pickup_lng) : null;
  const openMap = (app: MapApp) => {
    if (pickup) Linking.openURL(mapUrl(app, pickup.lat, pickup.lng, translate('Pickup'))).catch(() => Alert.alert('Could not open the map app', 'Choose another map app.'));
  };
  const [mapApp, setMapApp] = useState('');
  useEffect(() => { SecureStore.getItemAsync(MAP_APP_KEY).then((v) => setMapApp(v || '')).catch(() => {}); }, []);
  const pickMap = (app: MapApp, always: boolean) => {
    setMapApp(always ? app : '');
    (always ? SecureStore.setItemAsync(MAP_APP_KEY, app) : SecureStore.deleteItemAsync(MAP_APP_KEY)).catch(() => {});
    openMap(app);
  };
  const call = () => {
    if (trip?.passenger_phone) Linking.openURL('tel:' + trip.passenger_phone).catch(() => {});
  };
  const [sos, setSos] = useState(false);
  const sendSos = async () => {
    setSos(true);
    try {
      const l = await Location.getLastKnownPositionAsync().catch(() => null);
      await triggerSos({ rideId: Number(trip?.id) || undefined, lat: l?.coords.latitude ?? data.place?.lat, lng: l?.coords.longitude ?? data.place?.lng });
      Alert.alert('Alert sent', 'ETEL support has been notified of your emergency.');
    } catch (e) {
      Alert.alert('SOS failed', e instanceof Error ? e.message : 'Could not send the alert. Try again or call support directly.');
    } finally {
      setSos(false);
    }
  };
  const askSos = () =>
    Alert.alert('Send emergency alert?', 'ETEL support sees your place and this trip at once. Use it if you feel unsafe or something is wrong right now.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Send SOS now', style: 'destructive', onPress: sendSos },
    ]);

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
  const picking = flow.view === 'pickup' || flow.view === 'pin';
  const asked = !picking && (!!flow.req || !!flow.gone);
  const away = pickup ? awayFrom(data.place, pickup.lat, pickup.lng) : null;
  let way: MapWay | null = null;
  if (picking && trip && pickup) way = { key: 'p' + trip.id, from: pickup, to: null, me: true };
  else if (asked && flow.req) {
    const from = spot(flow.req.pickup_lat, flow.req.pickup_lng);
    if (from) way = { key: 'r' + flow.req.id, from, to: spot(flow.req.dropoff_lat, flow.req.dropoff_lng), me: false };
  }
  // Going to pickup: the sheet never covers the place bar and SOS (140).
  if (!allowed) return <View style={[styles.root, { backgroundColor: p.bg }]} />;
  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={styles.root}>
        <HomeMap place={data.place} mayRead={data.mayRead === true} hexes={data.hexes} size={data.hexSize} top={top + (picking ? 84 : asked ? 0 : 52)} bottom={sheetH - 20} target={target} way={way} />
        {picking && trip ? (
          <RideTop top={top} place={trip.pickup_address || t('Pickup')} away={away ? `${away.km.toFixed(1)} ${t('km')}` : ''} sending={sos} onSos={askSos} onChoose={() => setMaps(true)} onMaps={() => (mapApp ? openMap(mapApp as MapApp) : setMaps(true))} />
        ) : asked ? null : (
          <HomeTop top={top} state={data.state} city={lang === 'am' ? data.cityAm : data.city} busy={busyNames(data.areas)} onMenu={() => setMenu(true)} onBusy={() => setAreas(true)} />
        )}
        <View onLayout={(e) => setSheetH(Math.round(e.nativeEvent.layout.height))} style={[styles.sheet, { backgroundColor: p.surface, maxHeight: Math.round(picking ? height - top - 140 : height * (asked ? 0.84 : 0.68)) }]}>
          <View style={[styles.grab, { backgroundColor: p.border }]} />
          <ScrollView contentContainerStyle={[styles.pad, (picking || asked) && { paddingBottom: Math.max(insets.bottom, 14) }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {picking && trip ? <PickupSheet flow={flow} ride={trip} away={away} onCall={call} onChat={() => openPage('ridechat')} />
              : asked ? <RequestSheet flow={flow} at={data.ridesAt} vehicle={data.driver?.vehicle_type} onPage={openPage} />
              : <HomeSheet data={{ ...data, rides: flow.rides }} busy={busy} onOnline={goOnline} onOffline={goOffline} onAreas={() => setAreas(true)} onAllow={allow} onRetry={refresh} onRide={flow.show} onPage={openPage} />}
          </ScrollView>
        </View>
      </View>
      {picking || asked ? null : <DriverTabs onPage={openPage} />}
      {menu ? <DriverMenu items={items} onClose={() => setMenu(false)} /> : null}
      {maps ? <MapChoice now={mapApp} onPick={pickMap} onClose={() => setMaps(false)} /> : null}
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
