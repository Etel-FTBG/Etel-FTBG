import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Linking, Pressable, ScrollView, StyleSheet, useWindowDimensions, Vibration, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as SecureStore from 'expo-secure-store';
import * as Location from 'expo-location';
import { useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Alert, Text, translate, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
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
import { birr, busyNames, MoneyPageKey, nativePage, NativePage, WebPage } from '../driver/homeLogic';
import { askPrice, awayFrom, firstName, MAP_APPS, MapApp, mapUrl } from '../driver/rideLogic';
import { nativeDriver } from '../driver/nativeDriver';
import { placeName } from '../driver/tripLogic';
import { useRideFlow } from '../driver/useRideFlow';
import { useTripFlow } from '../driver/useTripFlow';
import { useRoute } from '../driver/useRoute';
import { Place, useDriverHome } from '../driver/useDriverHome';
import DriverTabs from '../driver/DriverTabs';
import HomeMap, { MapTarget, MapWay } from '../driver/HomeMap';
import HomeSheet from '../driver/HomeSheet';
import HomeTop from '../driver/HomeTop';
import MoneyPage from '../driver/MoneyPage';
import ChatsPage from '../driver/ChatsPage';
import CodePage from '../driver/CodePage';
import { phoneState } from '../driver/phoneState';
import ProblemPage from '../driver/ProblemPage';
import ProfilePage from '../driver/ProfilePage';
import { readDocs, readFix } from '../driver/profileActions';
import { DOCS, docsToFix, fixView, today } from '../driver/profileLogic';
import GroupPage from '../driver/GroupPage';
import OffersPage from '../driver/OffersPage';
import RideChat from '../driver/RideChat';
import { hailOnce } from '../driver/offerActions';
import { badge, offerCount, Pull } from '../driver/offersLogic';
import { useLoad } from '../driver/useMoney';
import { useEvery, useGroupTag, useUnread } from '../driver/useOffers';
import { boot } from '../api/client';
import PickupSheet from '../driver/PickupSheet';
import RequestSheet from '../driver/RequestSheet';
import RideTop from '../driver/RideTop';
import TripSheet, { TripDone, TripFoot } from '../driver/TripSheet';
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

// The native Driver Home (approved picture ND1), and on the same map the new ride, going to pickup, the PIN, the trip and the money (ND2 to ND5, ND9).
// What stays on the web (a new group trip, two-step sign-in, the printer) opens in the web Driver, and "back" returns here.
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

  // Offers, Money, Chats, Profile and the driver code lie over the map. n: "Pay now" opens Money again on its page.
  const [over, setOver] = useState<(NativePage & { n: number }) | null>(null);
  const [paying, setPaying] = useState(false); // money is being sent, a payment page or a question is open
  const [inside, setInside] = useState<'chat' | 'group' | 'problem' | null>(null); // in a trip: over the trip
  const pageBack = useRef(() => false);
  const closeRide = useRef(() => {});
  const openOver = useCallback((to: NativePage) => { pageBack.current = () => false; setOver((was) => ({ ...to, n: (was?.n || 0) + 1 })); }, []);
  const openWeb = useCallback((page: WebPage) => navigation.navigate('WebApp', { appKey: 'driver', skipSetup: true, page }), [navigation]);
  const openPage = useCallback((page: WebPage) => {
    const own = nativePage(page);
    if (!own) return openWeb(page);
    closeRide.current(); // "Pay now" on a ride that needs a payment first
    openOver(own);
  }, [openWeb, openOver]);

  useEffect(() => {
    if (shown) phoneState.tell('native').catch(() => {});
  }, [shown]);

  // The web Driver page must not run beside the native Driver.
  useEffect(() => {
    if (shown && host.active !== 'driver' && host.opened.includes('driver')) closeApp('driver');
  }, [shown, host]);

  // Opened by an alert or after a restart in a trip: go on to the ride, this Home stays below it.
  const [maps, setMaps] = useState(false);
  const [asking, setAsking] = useState(false); // "Go offline?" is open: a new ride must not open under it
  const own = useTripFlow(home, shown, net);
  const flow = useRideFlow(home, shown, busy || menu || areas || asking || paying || !!own.done);
  closeRide.current = flow.close;
  const open = route.params?.open;
  const want = route.params?.ride || 0;
  useEffect(() => {
    if (!open) return;
    navigation.setParams({ open: undefined, ride: undefined });
    flow.openFrom(open, want);
  }, [open, want, navigation]);
  // Navigation on our own map: it starts by itself with an accepted ride and goes on to the drop-off after the PIN.
  const [full, setFull] = useState(false);
  const [follow, setFollow] = useState(true);
  const back = () => {
    if (full) {
      setFull(false);
      return true;
    }
    if (inside) {
      if (!paying) setInside(null);
      return true;
    }
    if (own.back() || flow.back()) return true;
    if (!over || flow.view !== 'home') return false;
    if (!paying || over.tab === 'money') { if (!pageBack.current()) setOver(null); }
    return true;
  };
  const backRef = useRef(back);
  backRef.current = back;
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

  // Going to pickup and in the trip: call, message, the map app, SOS.
  const trip = data.ride;
  const driving = flow.view === 'trip';
  const goal = !trip ? null : driving ? spot(trip.dropoff_lat, trip.dropoff_lng) : flow.view === 'pay' ? null : spot(trip.pickup_lat, trip.pickup_lng);
  const goalName = driving ? placeName(trip?.dropoff_address) || (goal ? t('Drop-off') : t('Trip without a drop-off')) : trip?.pickup_address || t('Pickup');
  const navigate = (app: MapApp, lat: number, lng: number, name: string) => {
    Linking.openURL(mapUrl(app, lat, lng, name)).catch(() => Alert.alert('Could not open the map app', 'Choose another map app.'));
  };
  const legKey = trip && goal && flow.view !== 'home' ? `${trip.id}:${driving ? 'dropoff' : 'pickup'}:${goal.lat},${goal.lng}` : '';
  const nav = useRoute(legKey, driving ? 'dropoff' : 'pickup', data.mayRead === true);
  const guided = !!nav.guide;
  // A new leg or the end: the camera follows again, and full screen closes (the next road is not there yet).
  useEffect(() => { setFollow(true); setFull(false); }, [legKey]);
  const openMap = (app: MapApp) => { if (goal) navigate(app, goal.lat, goal.lng, goalName); };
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
  const inTrip = flow.view !== 'home';
  const picking = flow.view === 'pickup' || flow.view === 'pin';
  const asked = !inTrip && (!!flow.req || !!flow.gone || !!own.done);
  useEffect(() => { if (inTrip && !paying) setOver(null); }, [inTrip, paying]);
  useEffect(() => { if (!inTrip) setInside(null); }, [inTrip]);
  const user = session?.id || 0;
  const pull = useLoad<Pull>(user, 'offers', () => boot<Pull>('driver_get_pull_requests', {}));
  useEvery(pull.reload, over?.tab === 'offers' ? 10000 : 30000, shown && !inTrip && (data.state === 'online' || over?.tab === 'offers'));
  const tag = useGroupTag(Number(flow.req?.id || (picking && trip?.id) || 0));
  const unread = useUnread(Number(trip?.id) || 0, shown && inTrip && inside !== 'chat');
  const docs = useLoad(user, 'docs', readDocs);
  const fix = useLoad(user, 'fix', readFix);
  useEvery(() => { docs.reload(); fix.reload(); }, 180000, shown && !inTrip);
  const wrong = docsToFix(docs.data, today());
  const asks = fixView(fix.data);
  const toFix = asks?.go ? { title: 'The office asks you to fix something', sub: asks.words.map(t).join(', ') }
    : wrong.length ? { title: 'Fix my documents', sub: DOCS.filter((d) => wrong.includes(d.key)).map((d) => t(d.name)).join(', ') } : null;
  const page = { top, hidden: asked || inTrip };
  // Under an open page the sheet is taken away, so it cannot take the finger that scrolls the page.
  const covered = !!over && !page.hidden;
  const group = { user, shown, onBusy: setPaying, onNavigate: (lat: number, lng: number, name: string) => navigate((mapApp || 'google') as MapApp, lat, lng, name), onPost: () => openWeb('group') };
  const away = goal ? awayFrom(data.place, goal.lat, goal.lng) : null;
  const noNet = driving && !net;
  let way: MapWay | null = null;
  if (inTrip && trip && goal) way = { key: flow.view + trip.id + (driving && away ? ':' + Math.ceil(away.km) : ''), from: goal, to: null, me: true, end: driving }; // in the trip the map follows after each km
  else if (asked && flow.req) {
    const from = spot(flow.req.pickup_lat, flow.req.pickup_lng);
    if (from) way = { key: 'r' + flow.req.id, from, to: spot(flow.req.dropoff_lat, flow.req.dropoff_lng), me: false };
  }
  // In a trip the sheet never covers the place bar and SOS (140), nor the "No internet" note.
  if (!allowed) return <View style={[styles.root, { backgroundColor: p.bg }]} />;
  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <View style={styles.root}>
        <HomeMap place={data.place} mayRead={data.mayRead === true} hexes={inTrip ? [] : data.hexes} size={data.hexSize} top={top + (inTrip ? 84 : asked ? 0 : 52)} bottom={full ? 90 : sheetH - 20} target={target} way={way} vehicle={data.driver?.vehicle_type}
          road={nav.way?.line || null} at={nav.pos} bearing={nav.guide?.bearing || 0} follow={guided && follow && !inside} onDrag={() => setFollow(false)} />
        {inTrip && trip ? (
          <RideTop top={top} place={flow.view === 'pay' ? '' : goalName} go={!!goal} offline={noNet} away={away ? `${away.km.toFixed(1)} ${t(driving ? 'km left' : 'km')}` : ''} guide={nav.guide} full={full} onFull={() => { if (full) setFull(false); else { setFull(true); setFollow(true); } }} sending={sos} onSos={askSos} onChoose={() => setMaps(true)} onMaps={() => (mapApp ? openMap(mapApp as MapApp) : setMaps(true))} />
        ) : asked || covered ? null : (
          <HomeTop top={top} state={data.state} city={lang === 'am' ? data.cityAm : data.city} busy={busyNames(data.areas)} onMenu={() => setMenu(true)} onBusy={() => setAreas(true)} />
        )}
        <View onLayout={(e) => { const h = Math.round(e.nativeEvent.layout.height); if (h > 0) setSheetH(h); }} style={[styles.sheet, covered && styles.gone, full && styles.gone, { backgroundColor: p.surface, maxHeight: Math.round(inTrip ? height - top - (noNet ? 236 : 140) : height * (asked ? 0.84 : 0.68)) }]}>
          <View style={[styles.grab, { backgroundColor: p.border }]} />
          <ScrollView style={styles.scroll} contentContainerStyle={[styles.pad, (picking || asked) && { paddingBottom: Math.max(insets.bottom, 14) }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {picking && trip ? <PickupSheet flow={flow} ride={trip} away={away} onCall={call} onChat={() => setInside('chat')} unread={unread} onGroup={tag ? () => setInside('group') : undefined} />
              : inTrip && trip ? <TripSheet trip={own} flow={flow} ride={trip} at={data.rideAt} onCall={call} onChat={() => setInside('chat')} unread={unread} onGroup={() => setInside('group')} onProblem={() => setInside('problem')} />
              : own.done ? <TripDone trip={own} />
              : asked ? <RequestSheet flow={flow} at={data.ridesAt} vehicle={data.driver?.vehicle_type} group={tag} onPage={openPage} />
              : <HomeSheet data={{ ...data, rides: flow.rides }} busy={busy} onOnline={goOnline} onOffline={goOffline} onAreas={() => setAreas(true)} onAllow={allow} onRetry={refresh} onRide={flow.show} onPage={openPage} fix={toFix} />}
          </ScrollView>
          {inTrip && !picking ? <View style={[styles.foot, { paddingBottom: Math.max(insets.bottom, 14) }]}><TripFoot trip={own} /></View> : null}
        </View>
        {guided && !inside ? (
          <View style={[styles.nav, { bottom: full ? Math.max(insets.bottom, 14) : sheetH + 10 }]} pointerEvents="box-none">
            {follow ? null : <Pressable onPress={() => setFollow(true)} accessibilityRole="button" style={[styles.navBtn, { backgroundColor: p.surface }]}><Ionicons name="locate" size={20} color={p.blue} /><Text style={[styles.navT, { color: p.text }]}>Follow me</Text></Pressable>}
            {full ? <Pressable onPress={() => setFull(false)} accessibilityRole="button" style={[styles.navBtn, { backgroundColor: p.navy }]}><Ionicons name="contract" size={20} color="#FFFFFF" /><Text style={[styles.navT, { color: '#FFFFFF' }]}>Close full screen</Text></Pressable> : null}
          </View>
        ) : null}
        {over?.tab === 'money' ? <MoneyPage key={over.n} user={user} debt={data.debt} start={over.page as MoneyPageKey} {...page} onBusy={setPaying} onChanged={refresh} back={pageBack} /> : null}
        {over?.tab === 'offers' ? <OffersPage key={over.n} {...page} {...group} start={over.page as 'list' | 'group'} pull={pull} taking={flow.busy === 'accept'} onTake={flow.takeOffer} onPay={() => openPage('topup')} back={pageBack} /> : null}
        {over?.tab === 'chats' ? <ChatsPage key={over.n} {...page} user={user} onSupport={() => navigation.navigate('Support')} back={pageBack} /> : null}
        {over?.tab === 'profile' && session ? <ProfilePage key={over.n} {...page} session={session} driver={data.driver} debt={data.debt} docs={docs} fix={fix} mapName={MAP_APPS.find((a) => a.id === mapApp)?.name || ''} onMap={() => setMaps(true)} onBusy={setPaying} onChanged={refresh} back={pageBack}
          onOpen={(to) => { if (to === 'web') openWeb('profile'); else if (to === 'topup') openPage('topup'); else if (to === 'courier') navigation.navigate('WebApp', { appKey: 'courier' }); else navigation.navigate(to); }} /> : null}
        {over?.tab === 'home' ? <CodePage key={over.n} {...page} code={data.code} place={data.place} linking={flow.busy === 'accept'} onLink={(h, failed) => flow.own(() => hailOnce(h), failed)} onPay={() => openPage('topup')} onBack={() => setOver(null)} /> : null}
        {inTrip && trip && inside === 'chat' ? <RideChat key={trip.id} ride={Number(trip.id)} name={firstName(trip.passenger_name, t('Rider'))} top={top} shown={shown} onBack={() => setInside(null)} onSos={askSos} /> : null}
        {inTrip && inside === 'group' ? <GroupPage top={top} hidden={false} {...group} onBack={() => { if (!paying) setInside(null); }} onSos={askSos} /> : null}
        {inTrip && trip && inside === 'problem' ? <ProblemPage ride={Number(trip.id)} top={top} onBack={() => { if (!paying) setInside(null); }} onSos={askSos} onBusy={setPaying} /> : null}
      </View>
      {inTrip || asked ? null : <DriverTabs now={over?.tab || 'home'} offers={badge(offerCount(pull.data))} onTab={(tab) => { if (paying || flow.busy) return; if (tab === 'home') setOver(null); else openOver({ tab, page: tab === 'money' ? 'week' : 'list' }); }} />}
      {menu ? <DriverMenu items={items} onClose={() => setMenu(false)} /> : null}
      {maps ? <MapChoice now={mapApp} onPick={pickMap} onClose={() => setMaps(false)} /> : null}
      {areas ? <BusyAreas areas={data.areas} surge={data.surge} onClose={() => setAreas(false)} onShow={(a) => setTarget((was) => ({ at: { lat: a.lat, lng: a.lng }, n: (was?.n || 0) + 1 }))} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  gone: { display: 'none' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 10, elevation: 12, shadowColor: '#061230', shadowOpacity: 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: -6 } },
  grab: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  foot: { paddingHorizontal: 18, paddingTop: 6 },
  pad: { paddingHorizontal: 18, paddingBottom: 14 },
  nav: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  navBtn: { minHeight: 48, borderRadius: 24, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 13, marginRight: 'auto' },
  navT: { fontSize: 15, lineHeight: 22, fontFamily: font.bold },
});
