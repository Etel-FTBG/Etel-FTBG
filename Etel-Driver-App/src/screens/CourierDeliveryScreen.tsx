import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, TextProps, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Text as TranslatedText, TextInput, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import { useSession } from '../hub/session';
import { refreshHubConfig } from '../hub/appConfig';
import { lastDevicePoint, subscribeDevicePoint } from '../location/backgroundLocationTask';
import { success, tap } from '../utils/haptics';
import { qrRows } from '../driver/qr';
import { getCourierOrders, getCourierProfile } from '../api/courier';
import { useRoute } from '../driver/useRoute';
import CourierTurnBar from '../courier/CourierTurnBar';
import { nativeCourier } from '../courier/nativeCourier';
import CourierHomeMap from '../courier/CourierHomeMap';
import { courierPay, CourierJob, formatCourierPay } from '../courier/courierLogic';
import { activeOrders, cashToCollect, isPackage, qrText, stageOf, Step, Stop, stops } from '../courier/deliveryLogic';
import { askConfirm, checkConfirm, Confirm, packageStep, Problem, reportProblem } from '../courier/deliveryActions';
import type { CourierPoint } from '../courier/homeActions';

type Props = NativeStackScreenProps<RootStackParamList, 'CourierDelivery'>;

function Text(props: TextProps) {
  const { lang } = useLanguage();
  const style = StyleSheet.flatten(props.style);
  const fontFamily = lang === 'am' ? (style?.fontFamily === font.bold ? font.ethiopicBold : font.ethiopicRegular) : style?.fontFamily;
  return <TranslatedText {...props} style={[props.style, { fontFamily }]} />;
}

const NO_HEXES: never[] = [];
const message = (e: unknown, fallback: string): string => {
  const m = (e as { message?: unknown } | null)?.message;
  return typeof m === 'string' && m ? m : fallback;
};

export default function CourierDeliveryScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { p } = useTheme();
  const { t } = useLanguage();
  const session = useSession();
  const shown = useIsFocused();
  const [orders, setOrders] = useState<CourierJob[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [chosen, setChosen] = useState(0);
  const [done, setDone] = useState<{ order: CourierJob; status: string } | null>(null);
  const [point, setPoint] = useState<CourierPoint | null>(() => {
    const last = lastDevicePoint();
    return last ? { lat: last.lat, lng: last.lng, heading: last.heading, at: last.at } : null;
  });
  const [target, setTarget] = useState<{ at: { lat: number; lng: number }; n: number } | null>(null);
  const before = useRef<CourierJob[]>([]);
  const [mayRead, setMayRead] = useState(false);
  const [full, setFull] = useState(false);
  const [follow, setFollow] = useState(false);
  const [vehicle, setVehicle] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Location.getForegroundPermissionsAsync().then((r) => { if (live) setMayRead(r.granted); }).catch(() => {});
    getCourierProfile().then((r) => { if (live) setVehicle(r.vehicle_type || null); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const load = useCallback(async () => {
    try {
      const result = await getCourierOrders();
      if (!Array.isArray(result.orders)) throw new Error('Could not load your delivery.');
      const now = activeOrders(result.orders);
      for (const was of before.current) {
        const after = result.orders.find((o) => Number(o.id) === Number(was.id));
        if (after && !now.includes(after)) setDone({ order: after, status: String(after.status) });
      }
      before.current = now;
      setOrders(now);
      setLoadError('');
    } catch (e) {
      setLoadError(message(e, 'Could not load your delivery.'));
    }
  }, []);

  useEffect(() => subscribeDevicePoint((next) => setPoint({ lat: next.lat, lng: next.lng, heading: next.heading, at: next.at })), []);
  useFocusEffect(useCallback(() => {
    let live = true;
    const verify = async () => {
      await refreshHubConfig();
      if (live && !nativeCourier.isOn()) navigation.replace('WebApp', { appKey: 'courier' });
    };
    verify();
    load();
    const orderTimer = setInterval(load, 10000);
    const switchTimer = setInterval(verify, 60000);
    return () => {
      live = false;
      clearInterval(orderTimer);
      clearInterval(switchTimer);
    };
  }, [load, navigation]));

  useEffect(() => {
    if (!session && navigation.isFocused()) navigation.navigate('Hub', undefined, { pop: true });
  }, [session, navigation]);

  const order = orders?.find((o) => Number(o.id) === chosen) || orders?.[0] || null;
  const two = useMemo(() => (order ? stops(order) : null), [order]);
  const pins = useMemo(() => {
    if (!two) return [];
    const list = [];
    if (two.from.at) list.push({ key: 'from', at: two.from.at, title: two.from.name, color: 'gold' });
    if (two.to.at) list.push({ key: 'to', at: two.to.at, title: two.to.name, color: 'azure' });
    return list;
  }, [two]);

  // The road on our own map: to the shop or sender, then to the customer. It only guides; without it the pins stay.
  const leg = order && stageOf(order) === 'deliver' ? 'dropoff' : 'pickup';
  const nav = useRoute(order && !done && shown ? `${order.id}:${leg}` : '', leg, mayRead, Number(order?.id) || 0);
  const onRoad = !!(nav.way && nav.guide);
  useEffect(() => {
    if (!onRoad) { setFull(false); setFollow(false); }
  }, [onRoad]);
  const here = nav.pos ? { lat: nav.pos.lat, lng: nav.pos.lng, heading: nav.guide ? nav.guide.bearing : null, at: Date.now() } : point;
  const toggleFull = () => { tap(); setFull(!full); setFollow(!full); };

  if (!session || !nativeCourier.isOn()) return <View style={[styles.root, { backgroundColor: p.bg }]} />;

  // The sheet covers the lower part of the map: centre a little south of the place, so that the pin is seen above the sheet.
  const show = (at: { lat: number; lng: number }) => setTarget((was) => ({ at: { lat: at.lat - 0.011, lng: at.lng }, n: (was?.n || 0) + 1 }));
  const backToJobs = () => { tap(); setDone(null); navigation.replace('CourierHome'); };
  const web = () => { tap(); navigation.navigate('WebApp', { appKey: 'courier' }); };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      {shown ? (
        <CourierHomeMap place={here} vehicleType={vehicle} hexes={NO_HEXES} hexSize={700} target={target} pins={pins}
          road={nav.way?.line || null} follow={follow} bearing={nav.guide?.bearing || 0} onDrag={() => setFollow(false)} cover={full ? 0 : height * 0.5} />
      ) : null}
      {nav.guide && two ? (
        <CourierTurnBar top={Math.max(insets.top, 16) + 4} place={(leg === 'pickup' ? two.from : two.to).name} guide={nav.guide} full={full} onFull={toggleFull} />
      ) : null}
      {full && !follow ? (
        <View style={[styles.full, { bottom: Math.max(insets.bottom, 12) + 70 }]}>
          <Button label={t('Follow me')} onPress={() => { tap(); setFollow(true); }} main />
        </View>
      ) : null}
      {full ? (
        <View style={[styles.full, { bottom: Math.max(insets.bottom, 12) }]}>
          <Button label={t('Close full screen')} onPress={toggleFull} />
        </View>
      ) : null}
      <Pressable onPress={() => { tap(); navigation.goBack(); }} accessibilityRole="button" accessibilityLabel={t('Back')}
        style={[styles.back, { top: Math.max(insets.top, 16) + 4, backgroundColor: p.surface }]}>
        <Ionicons name="arrow-back" size={21} color={p.text} />
      </Pressable>
      <View style={[styles.sheet, { backgroundColor: p.surface, borderColor: p.border, maxHeight: height * 0.64, paddingBottom: Math.max(insets.bottom, 12) }, full && styles.gone]}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[styles.title, { color: p.text }]}>{t('Your delivery')}</Text>
          {loadError ? <Note text={t(loadError)} /> : null}
          {done ? (
            <View style={styles.block}>
              <Text style={[styles.stage, { color: done.status === 'delivered' ? p.ok : p.warnText }]}>
                {done.status === 'delivered' ? t('Delivered') : t('This order was cancelled.')}
              </Text>
              {done.status === 'delivered' && courierPay(done.order) !== null ? <Row label={t('Your pay')} value={formatCourierPay(courierPay(done.order) as number)} /> : null}
              <Button label={t('Back to jobs')} onPress={backToJobs} main />
            </View>
          ) : orders && !order ? (
            <View style={styles.block}>
              <Text style={[styles.body, { color: p.text }]}>{t('No active delivery.')}</Text>
              <Button label={t('Back to jobs')} onPress={backToJobs} main />
            </View>
          ) : null}
          {!done && orders && orders.length > 1 ? (
            <View style={styles.tabs}>
              {orders.map((o) => (
                <Button key={String(o.id)} label={String(o.order_code || o.id)} onPress={() => setChosen(Number(o.id))} main={o === order} />
              ))}
            </View>
          ) : null}
          {!done && order && two ? <Delivery key={String(order.id)} order={order} from={two.from} to={two.to} show={show} reload={load} /> : null}
          <Pressable onPress={web} accessibilityRole="button" style={styles.link}>
            <Text style={[styles.linkText, { color: p.blueText }]}>{t('Open web Courier')}</Text>
            <Text style={[styles.small, { color: p.textSecondary }]}>{t('Chat and photo proof')}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </View>
  );
}

function Delivery({ order, from, to, show, reload }: { order: CourierJob; from: Stop; to: Stop; show: (at: { lat: number; lng: number }) => void; reload: () => Promise<void> }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const id = Number(order.id);
  const pkg = isPackage(order);
  const step: Step = stageOf(order) === 'pickup' ? 'pickup' : 'delivery';
  const stop = step === 'pickup' ? from : to;
  const cash = cashToCollect(order);
  const pay = courierPay(order);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const [confirm, setConfirm] = useState<Confirm>('none');
  const [pin, setPin] = useState('');
  const [qr, setQr] = useState(false);
  const [problems, setProblems] = useState(false);

  // What the server already has (the screen may have been closed after asking), then again every 5 seconds while waiting.
  useEffect(() => {
    setConfirm('none');
    setQr(false);
    setPin('');
    setError('');
    if (pkg) return;
    let live = true;
    const ask = () => checkConfirm(id, step).then((c) => {
      if (!live) return;
      setConfirm(c);
      if (c === 'confirmed') reload();
    }).catch(() => {});
    ask();
    const timer = setInterval(ask, 5000);
    return () => { live = false; clearInterval(timer); };
  }, [id, step, pkg, reload]);

  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    setError('');
    setSent('');
    tap();
    try {
      await work();
    } catch (e) {
      setError(message(e, 'Try again'));
    } finally {
      setBusy(false);
    }
  };
  const ask = () => run(async () => setConfirm(await askConfirm(id, step)));
  const showQr = () => {
    if (qr) { setQr(false); return; }
    setQr(true);
    // The customer's app needs a waiting request before it can scan (as on the web Courier).
    if (step === 'delivery' && confirm !== 'pending') ask();
  };
  const sendPin = () => run(async () => {
    await packageStep(id, step, pin);
    success();
    setPin('');
    await reload();
  });
  const report = (kind: Problem) => run(async () => {
    await reportProblem(id, kind);
    setProblems(false);
    setSent('Report sent. Keep the order until the team answers.');
  });

  const title = step === 'delivery' ? t('Go to the customer') : pkg ? t('Go to the sender') : t('Go to the shop');
  const kinds: { key: Problem; label: string }[] = [
    { key: 'shop_closed', label: t('Shop is closed or not ready') },
    { key: 'no_answer', label: t('Customer is not answering') },
    { key: 'wrong_address', label: t('Wrong address') },
    { key: 'accident', label: t('Accident or vehicle broke down') },
  ];

  return (
    <View style={styles.block}>
      <Text style={[styles.stage, { color: p.blueText }]}>{title}</Text>
      <Text style={[styles.body, { color: p.text }]}>{stop.name}</Text>
      <Text style={[styles.small, { color: p.textSecondary }]}>{[String(order.order_code || ''), stop.address].filter(Boolean).join(' · ')}</Text>
      <View style={styles.tabs}>
        {stop.phone ? <Button label={t('Call')} onPress={() => { tap(); Linking.openURL('tel:' + stop.phone).catch(() => {}); }} /> : null}
        {stop.at ? <Button label={t('Show on map')} onPress={() => { tap(); show(stop.at as { lat: number; lng: number }); }} /> : null}
      </View>
      {cash !== null ? <Row label={t('Collect cash')} value={formatCourierPay(cash)} /> : (
        <Text style={[styles.small, { color: p.textSecondary }]}>{t('Paid already. Collect nothing.')}</Text>
      )}
      {pay !== null ? <Row label={t('Your pay')} value={formatCourierPay(pay)} /> : null}

      {pkg ? (
        <View style={styles.block}>
          <Text style={[styles.body, { color: p.text }]}>{step === 'pickup' ? t('Pickup PIN') : t('Delivery PIN')}</Text>
          <Text style={[styles.small, { color: p.textSecondary }]}>{step === 'pickup' ? t('Ask the sender for the 4 digits.') : t('Ask the recipient for the 4 digits.')}</Text>
          <TextInput value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 4))} keyboardType="number-pad" maxLength={4}
            accessibilityLabel={step === 'pickup' ? t('Pickup PIN') : t('Delivery PIN')}
            style={[styles.pin, { color: p.text, borderColor: p.border, backgroundColor: p.surfaceAlt }]} />
          <Button label={step === 'pickup' ? t('Confirm pickup') : t('Confirm delivery')} onPress={sendPin} main off={busy || pin.length !== 4} />
        </View>
      ) : (
        <View style={styles.block}>
          {confirm === 'pending' ? (
            <Note text={step === 'pickup' ? t('Waiting for the shop to confirm…') : t('Waiting for the customer to confirm…')} />
          ) : (
            <>
              {confirm === 'rejected' ? <Note text={t('Not confirmed. Ask again.')} /> : null}
              <Button label={step === 'pickup' ? t('Ask the shop to confirm pickup') : t('Ask the customer to confirm delivery')} onPress={ask} main off={busy} />
            </>
          )}
          <Button label={qr ? t('Hide QR') : t('Show QR')} onPress={showQr} />
          {qr ? <Qr text={qrText(id, step)} /> : null}
        </View>
      )}
      {error ? <Note text={t(error)} /> : null}
      {sent ? <Note text={t(sent)} /> : null}
      <Button label={t('Report a problem')} onPress={() => { tap(); setProblems((v) => !v); }} />
      {problems ? kinds.map((k) => <Button key={k.key} label={k.label} onPress={() => report(k.key)} off={busy} />) : null}
    </View>
  );
}

function Qr({ text }: { text: string }) {
  const { t } = useLanguage();
  const rows = useMemo(() => qrRows(text) || [], [text]);
  return (
    <View style={styles.qrBox}>
      <View style={styles.qr} accessibilityLabel="QR">
        {rows.map((row, y) => (
          <View key={y} style={styles.qrRow}>
            {row.map((on, x) => <View key={x} style={[styles.dot, on ? styles.dotOn : null]} />)}
          </View>
        ))}
      </View>
      <Text style={styles.qrHint}>{t('They scan it in their ETEL app.')}</Text>
    </View>
  );
}

function Button({ label, onPress, main, off }: { label: string; onPress: () => void; main?: boolean; off?: boolean }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} disabled={off} accessibilityRole="button"
      style={[styles.button, { backgroundColor: main ? p.goldFill : p.surface, borderColor: main ? p.goldFill : p.border, opacity: off ? 0.5 : 1 }]}>
      <Text style={[styles.buttonText, { color: main ? p.onGold : p.text }]}>{label}</Text>
    </Pressable>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const { p } = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.body, { color: p.textSecondary }]}>{label}</Text>
      <Text style={[styles.money, { color: p.moneyText, backgroundColor: p.moneyBg }]}>{value}</Text>
    </View>
  );
}

function Note({ text }: { text: string }) {
  const { p } = useTheme();
  return <Text accessibilityLiveRegion="polite" style={[styles.note, { color: p.text, backgroundColor: p.warnBg }]}>{text}</Text>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  full: { position: 'absolute', left: 16, right: 16 },
  gone: { display: 'none' },
  back: { position: 'absolute', left: 12, width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 12, paddingHorizontal: 16, elevation: 8 },
  content: { gap: 8, paddingBottom: 8 },
  block: { gap: 8 },
  title: { fontSize: 20, lineHeight: 28, fontFamily: font.bold },
  stage: { fontSize: 17, lineHeight: 25, fontFamily: font.bold },
  body: { fontSize: 15, lineHeight: 22, fontFamily: font.bold },
  small: { fontSize: 13, lineHeight: 19, fontFamily: font.regular },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  money: { overflow: 'hidden', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, fontSize: 15, lineHeight: 21, fontFamily: font.bold, fontVariant: ['tabular-nums'] },
  button: { minHeight: 48, minWidth: 96, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 15, lineHeight: 22, fontFamily: font.bold, textAlign: 'center' },
  pin: { minHeight: 56, borderWidth: 1, borderRadius: 14, fontSize: 26, letterSpacing: 12, textAlign: 'center', fontFamily: font.bold },
  note: { overflow: 'hidden', padding: 12, borderRadius: 12, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  qrBox: { alignSelf: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, gap: 10 },
  qr: { padding: 8 },
  qrRow: { flexDirection: 'row' },
  dot: { width: 6, height: 6 },
  dotOn: { backgroundColor: '#000000' },
  qrHint: { fontSize: 13, lineHeight: 18, color: '#111111', fontFamily: font.regular },
  link: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
});
