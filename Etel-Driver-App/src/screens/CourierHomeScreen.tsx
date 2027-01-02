import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, TextProps, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Alert, Text as TranslatedText, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import { useSession } from '../hub/session';
import { refreshHubConfig } from '../hub/appConfig';
import { isOnline, subscribeConnectivity } from '../net/connectivity';
import { lastDevicePoint, subscribeDevicePoint } from '../location/backgroundLocationTask';
import { success, tap } from '../utils/haptics';
import { CourierJobFilter, courierPay, filterCourierJobs, formatCourierPay } from '../courier/courierLogic';
import { acceptCourierJobOnce, CourierPoint, goCourierOfflineOnce, goCourierOnlineOnce } from '../courier/homeActions';
import { nativeCourier } from '../courier/nativeCourier';
import { useCourierHome } from '../courier/useCourierHome';
import CourierHomeMap from '../courier/CourierHomeMap';
import type { CourierJob } from '../courier/courierLogic';

type Props = NativeStackScreenProps<RootStackParamList, 'CourierHome'>;
type Filter = { key: CourierJobFilter; label: string };
function Text(props: TextProps) {
  const { lang } = useLanguage();
  const style = StyleSheet.flatten(props.style);
  const fontFamily = lang === 'am'
    ? style?.fontFamily === font.bold ? font.ethiopicBold : font.ethiopicRegular
    : style?.fontFamily;
  return <TranslatedText {...props} style={[props.style, { fontFamily }]} />;
}

const FILTERS: Filter[] = [
  { key: 'all', label: 'All jobs' },
  { key: 'shop', label: 'Shop orders' },
  { key: 'package', label: 'Packages' },
  { key: 'best', label: 'Best pay' },
];
const HAWASSA = { lat: 7.0621, lng: 38.4761 };

function textOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function Skeleton() {
  const { p } = useTheme();
  return (
    <View accessibilityLabel="Loading jobs" accessibilityRole="progressbar" style={styles.skeleton}>
      {[0, 1, 2].map((n) => (
        <View key={n} style={[styles.skeletonRow, { borderBottomColor: p.border }]}>
          <View style={[styles.skeletonLine, styles.skeletonLong, { backgroundColor: p.surfaceAlt }]} />
          <View style={[styles.skeletonLine, styles.skeletonShort, { backgroundColor: p.surfaceAlt }]} />
        </View>
      ))}
    </View>
  );
}

export default function CourierHomeScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { p, mode, toggle: toggleTheme } = useTheme();
  const { lang, t, toggle: toggleLanguage } = useLanguage();
  const session = useSession();
  const shown = useIsFocused();
  const home = useCourierHome(session?.id || 0, shown);
  const { data } = home;
  const [net, setNet] = useState(isOnline());
  const [busy, setBusy] = useState(false);
  const [accepting, setAccepting] = useState<number | null>(null);
  const [acceptError, setAcceptError] = useState('');
  const [actionError, setActionError] = useState('');
  const [filter, setFilter] = useState<CourierJobFilter>('all');
  const [point, setPoint] = useState<CourierPoint | null>(() => {
    const last = lastDevicePoint();
    return last ? { lat: last.lat, lng: last.lng, heading: last.heading, at: last.at } : null;
  });
  const [target, setTarget] = useState<{ at: { lat: number; lng: number }; n: number } | null>(null);

  useEffect(() => subscribeConnectivity(setNet), []);
  useEffect(() => subscribeDevicePoint((next) => setPoint({ lat: next.lat, lng: next.lng, heading: next.heading, at: next.at })), []);

  const openWeb = useCallback((replace = false) => {
    const params = { appKey: 'courier' };
    if (replace) navigation.replace('WebApp', params);
    else navigation.navigate('WebApp', params);
  }, [navigation]);

  useFocusEffect(useCallback(() => {
    let live = true;
    const verify = async () => {
      await refreshHubConfig();
      if (live && !nativeCourier.isOn()) openWeb(true);
    };
    verify();
    const timer = setInterval(verify, 60000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [openWeb]));

  useEffect(() => {
    if (!session && navigation.isFocused()) navigation.navigate('Hub', undefined, { pop: true });
  }, [session, navigation]);

  useEffect(() => {
    if (data.profileFresh && data.activeChecked && data.hasActiveOrder) navigation.replace('CourierDelivery');
    else if (data.profileFresh && data.profile && data.profile.approval_status !== 'approved') openWeb(true);
  }, [data.profileFresh, data.activeChecked, data.hasActiveOrder, data.profile, openWeb, navigation]);

  const online = data.profile?.status === 'online' || data.profile?.status === 'busy';
  const jobs = useMemo(() => filterCourierJobs(data.jobs, filter), [data.jobs, filter]);
  const goOnline = async () => {
    if (busy || !net) return;
    setBusy(true);
    setActionError('');
    try {
      setPoint(await goCourierOnlineOnce());
      success();
      await home.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('Could not go online'));
    } finally {
      setBusy(false);
    }
  };
  const goOffline = async () => {
    if (busy || !net) return;
    setBusy(true);
    setActionError('');
    try {
      await goCourierOfflineOnce();
      success();
      await home.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('Could not go offline'));
    } finally {
      setBusy(false);
    }
  };
  const askOffline = () => Alert.alert(t('Go offline?'), t('New delivery jobs stop until you go online again.'), [
    { text: t('Stay online'), style: 'cancel' },
    { text: t('Go offline'), onPress: goOffline },
  ]);
  const allowLocation = async () => {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') await Linking.openSettings();
      else await home.refresh();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : t('Location permission is needed to go online.'));
    }
  };
  const accept = async (job: CourierJob) => {
    if (accepting !== null || !net) return;
    const id = Number(job.id);
    setAccepting(id);
    setAcceptError('');
    tap();
    try {
      await acceptCourierJobOnce(id);
      success();
      navigation.replace('CourierDelivery');
    } catch (error) {
      setAcceptError(error instanceof Error ? error.message : t('Could not accept this job'));
    } finally {
      setAccepting(null);
    }
  };
  const recenter = async () => {
    tap();
    let at = point && Date.now() - point.at < 5 * 60 * 1000 ? { lat: point.lat, lng: point.lng } : null;
    if (!at && data.mayReadLocation) {
      // Offline no position is tracked: ask the phone for the last one it knows.
      const last = await Location.getLastKnownPositionAsync().catch(() => null);
      if (last) {
        at = { lat: last.coords.latitude, lng: last.coords.longitude };
        setPoint({ ...at, heading: last.coords.heading, at: Math.round(last.timestamp) });
      }
    }
    const to = at || HAWASSA;
    setTarget((was) => ({ at: to, n: (was?.n || 0) + 1 }));
  };

  if (!session || !nativeCourier.isOn()) return <View style={[styles.root, { backgroundColor: p.bg }]} />;

  const criticalError = data.profileError || data.activeError;
  const firstLoad = data.loading || !data.profileFresh || !data.activeChecked;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <CourierHomeMap
        place={point}
        vehicleType={data.profile?.vehicle_type}
        hexes={data.hexes}
        hexSize={data.hexSize}
        target={target}
      />
      <View style={[styles.top, { top: Math.max(insets.top, 16) + 4 }]}>
        <Pressable onPress={() => { tap(); navigation.goBack(); }} accessibilityRole="button" accessibilityLabel={t('Back')} style={[styles.iconButton, { backgroundColor: p.surface }]}>
          <Ionicons name="arrow-back" size={21} color={p.text} />
        </Pressable>
        <Image source={require('../../assets/apps/courier.png')} style={styles.logo} resizeMode="contain" />
        <View style={styles.titleBlock}>
          <Text style={[styles.title, { color: p.text }]} numberOfLines={1}>ETEL {t('Courier')}</Text>
          <Text style={[styles.subtitle, { color: p.textSecondary }]} numberOfLines={1}>{t('Available delivery jobs')}</Text>
        </View>
        <Pressable onPress={() => { tap(); toggleTheme(); }} accessibilityRole="button" accessibilityLabel={t(mode === 'dark' ? 'Light colours' : 'Dark colours')} style={[styles.iconButton, { backgroundColor: p.surface }]}>
          <Ionicons name={mode === 'dark' ? 'sunny-outline' : 'moon-outline'} size={20} color={p.text} />
        </Pressable>
        <Pressable onPress={() => { tap(); toggleLanguage(); }} accessibilityRole="button" accessibilityLabel={t('Change language')} style={[styles.langButton, { backgroundColor: p.surface, borderColor: p.border }]}>
          <Text style={[styles.langText, { color: p.text }]}>{lang === 'am' ? 'EN' : 'አማ'}</Text>
        </Pressable>
      </View>
      {lang === 'am' ? (
        <View style={[styles.draftTag, { top: Math.max(insets.top, 16) + 58, backgroundColor: p.surface, borderColor: p.border }]}>
          <Text style={[styles.draftText, { color: p.textSecondary }]}>{t('Amharic draft')}</Text>
        </View>
      ) : null}
      {!net ? (
        <View style={[styles.network, { top: Math.max(insets.top, 16) + (lang === 'am' ? 88 : 62), backgroundColor: p.navy }]}>
          <Ionicons name="cloud-offline-outline" size={17} color="#FFFFFF" />
          <Text style={styles.networkText}>{t('No connection')} · {t('Offline. Job actions are unavailable.')}</Text>
        </View>
      ) : null}
      <Pressable
        onPress={recenter}
        accessibilityRole="button"
        accessibilityLabel={t('Show my place on the map')}
        style={[styles.recenter, { bottom: Math.min(height * 0.74, height - 130), backgroundColor: p.surface, borderColor: p.border }]}>
        <Ionicons name="locate-outline" size={21} color={p.blueText} />
      </Pressable>
      <View style={[styles.sheet, { backgroundColor: p.surface, borderColor: p.border, maxHeight: height * 0.72, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={[styles.grab, { backgroundColor: p.border }]} />
        <View style={styles.sheetHead}>
          <View style={styles.sheetTitleBox}>
            <Text style={[styles.sheetTitle, { color: p.text }]}>{t('Jobs near you')}</Text>
            <Text style={[styles.sheetMeta, { color: online ? p.ok : p.textMuted }]}>{online ? t('Online') : t('Offline')}</Text>
          </View>
          <Pressable onPress={() => { tap(); home.refresh(); }} accessibilityRole="button" accessibilityLabel={t('Try again')} style={[styles.iconButton, { backgroundColor: p.surfaceAlt }]}>
            <Ionicons name="refresh-outline" size={20} color={p.blueText} />
          </Pressable>
        </View>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
            {FILTERS.map((option) => {
              const selected = filter === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => { tap(); setFilter(option.key); }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.filter, { backgroundColor: selected ? p.navy : p.surface, borderColor: selected ? p.navy : p.border }]}>
                  <Text style={[styles.filterText, { color: selected ? '#FFFFFF' : p.text }]}>{t(option.label)}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
          {criticalError ? (
            <Message
              icon="alert-circle-outline"
              message={criticalError}
              action={t('Try again')}
              onAction={() => { tap(); home.refresh(); }}
            />
          ) : firstLoad ? (
            <Skeleton />
          ) : data.jobsError ? (
            <Message
              icon="cloud-offline-outline"
              message={data.jobsError}
              action={t('Try again')}
              onAction={() => { tap(); home.refresh(); }}
            />
          ) : null}
          {acceptError ? (
            <Message
              icon="alert-circle-outline"
              message={acceptError}
              action={t('Open web Courier')}
              onAction={() => openWeb()}
            />
          ) : null}
          {actionError ? (
            <Message
              icon="alert-circle-outline"
              message={actionError}
              action={t('Open web Courier')}
              onAction={() => openWeb()}
            />
          ) : null}
          {!criticalError && !firstLoad && !data.jobsError && jobs.length === 0 ? (
            <View style={styles.empty}>
              <Ionicons name="navigate-outline" size={28} color={p.textMuted} />
              <Text style={[styles.emptyTitle, { color: p.text }]}>{t('No jobs near you right now.')}</Text>
              <Text style={[styles.emptyHint, { color: p.textSecondary }]}>{t('Try again')}</Text>
            </View>
          ) : null}
          {!criticalError && !firstLoad && !data.jobsError ? jobs.map((job) => (
            <JobRow
              key={String(job.id)}
              job={job}
              busy={accepting === Number(job.id)}
              disabled={!net || courierPay(job) === null}
              onAccept={() => accept(job)}
            />
          )) : null}
        </ScrollView>
        <View style={[styles.footer, { borderTopColor: p.border }]}>
          {data.mayReadLocation === false ? (
            <Pressable onPress={() => { tap(); allowLocation(); }} accessibilityRole="button" style={[styles.permission, { backgroundColor: p.warnBg }]}>
              <Ionicons name="location-outline" size={18} color={p.warnText} />
              <Text style={[styles.permissionText, { color: p.text }]}>{t('Location permission is needed to go online.')}</Text>
              <Text style={[styles.permissionAction, { color: p.blueText }]}>{t('Allow location')}</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={online ? askOffline : goOnline}
            disabled={busy || !net}
            accessibilityRole="button"
            style={[styles.primary, { backgroundColor: online ? p.surfaceAlt : p.goldFill, borderColor: online ? p.border : p.goldFill, opacity: busy || !net ? 0.55 : 1 }]}>
            <Ionicons name={online ? 'pause-circle-outline' : 'radio-button-on-outline'} size={20} color={online ? p.text : p.onGold} />
            <Text style={[styles.primaryText, { color: online ? p.text : p.onGold }]}>
              {busy ? t(online ? 'Going offline…' : 'Going online…') : t(online ? 'Go offline' : 'Go online')}
            </Text>
          </Pressable>
          <Pressable onPress={() => { tap(); openWeb(); }} accessibilityRole="button" style={styles.webLink}>
            <Text style={[styles.webLinkText, { color: p.blueText }]}>{t('Open web Courier')}</Text>
            <Ionicons name="open-outline" size={17} color={p.blueText} />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

function Message({ icon, message, action, onAction }: { icon: keyof typeof Ionicons.glyphMap; message: string; action: string; onAction: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.message, { backgroundColor: p.warnBg, borderColor: p.border }]}>
      <Ionicons name={icon} size={20} color={p.warnText} />
      <View style={styles.messageCopy}>
        <Text style={[styles.messageText, { color: p.text }]}>{t(message)}</Text>
        <Pressable onPress={() => { tap(); onAction(); }} accessibilityRole="button" style={styles.messageAction}>
          <Text style={[styles.messageActionText, { color: p.blueText }]}>{action}</Text>
        </Pressable>
      </View>
    </View>
  );
}

function JobRow({ job, busy, disabled, onAccept }: { job: CourierJob; busy: boolean; disabled: boolean; onAccept: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const pay = courierPay(job);
  const packageJob = job.order_kind === 'package';
  const pickup = textOr(job.pickup_address || job.sg_business_name || job.from_zone, t('Pickup'));
  const drop = textOr(job.to_zone || job.recipient_address, t('Drop-off'));
  const code = textOr(job.order_code, t('Available delivery jobs'));
  return (
    <View style={[styles.job, { borderBottomColor: p.border }]}>
      <View style={styles.jobHead}>
        <View style={[styles.jobIcon, { backgroundColor: p.blueBg }]}>
          <Ionicons name={packageJob ? 'cube-outline' : 'storefront-outline'} size={19} color={p.blueText} />
        </View>
        <View style={styles.jobTitleBox}>
          <Text style={[styles.jobCode, { color: p.text }]} numberOfLines={1}>{code}</Text>
          <Text style={[styles.jobType, { color: p.textSecondary }]}>{t(packageJob ? 'Package' : 'Shop order')}</Text>
        </View>
        <Text style={[styles.money, { color: p.moneyText, backgroundColor: p.moneyBg }]}>{pay === null ? t('Pay unavailable') : formatCourierPay(pay)}</Text>
      </View>
      <View style={styles.route}>
        <View style={[styles.routeLine, { backgroundColor: p.blue }]} />
        <Text style={[styles.routeText, { color: p.text }]} numberOfLines={1}>{pickup}</Text>
      </View>
      <View style={styles.route}>
        <View style={[styles.routeDot, { borderColor: p.blue }]} />
        <Text style={[styles.routeText, { color: p.textSecondary }]} numberOfLines={1}>{drop}</Text>
      </View>
      <View style={styles.jobFoot}>
        {String(job.payment_method || '').toLowerCase() === 'cash' ? (
          <View style={[styles.cash, { backgroundColor: p.surfaceAlt }]}>
            <Text style={[styles.cashText, { color: p.textSecondary }]}>{t('Cash')}</Text>
          </View>
        ) : <View />}
        <Pressable
          onPress={onAccept}
          disabled={busy || disabled}
          accessibilityRole="button"
          style={[styles.accept, { backgroundColor: p.surface, borderColor: p.border, opacity: busy || disabled ? 0.5 : 1 }]}>
          <Text style={[styles.acceptText, { color: p.text }]}>{busy ? t('Accepting…') : t('Accept')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  top: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  iconButton: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  logo: { width: 34, height: 34 },
  titleBlock: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, lineHeight: 22, fontFamily: font.bold },
  subtitle: { fontSize: 13, lineHeight: 18, fontFamily: font.regular },
  langButton: { minWidth: 48, height: 48, paddingHorizontal: 8, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  langText: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
  draftTag: { position: 'absolute', right: 14, paddingHorizontal: 9, paddingVertical: 4, borderWidth: 1, borderRadius: 10 },
  draftText: { fontSize: 13, lineHeight: 18, fontFamily: font.bold },
  network: { position: 'absolute', left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  networkText: { flex: 1, color: '#FFFFFF', fontSize: 13, lineHeight: 18, fontFamily: font.regular },
  recenter: { position: 'absolute', right: 16, width: 48, height: 48, borderWidth: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center', elevation: 3 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 8, paddingHorizontal: 16, elevation: 8 },
  grab: { width: 42, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 8 },
  sheetTitleBox: { flex: 1 },
  sheetTitle: { fontSize: 20, lineHeight: 28, fontFamily: font.bold },
  sheetMeta: { fontSize: 13, lineHeight: 19, fontFamily: font.regular },
  scroll: { flexShrink: 1 },
  scrollContent: { paddingBottom: 8 },
  filters: { gap: 8, paddingBottom: 8 },
  filter: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 22, borderWidth: 1 },
  filterText: { fontSize: 13, lineHeight: 19, fontFamily: font.bold },
  skeleton: { gap: 4, marginTop: 2 },
  skeletonRow: { minHeight: 70, justifyContent: 'center', gap: 10, borderBottomWidth: 1 },
  skeletonLine: { height: 12, borderRadius: 6 },
  skeletonLong: { width: '72%' },
  skeletonShort: { width: '42%' },
  empty: { alignItems: 'center', justifyContent: 'center', paddingVertical: 22, gap: 5 },
  emptyTitle: { fontSize: 16, lineHeight: 23, fontFamily: font.bold, textAlign: 'center' },
  emptyHint: { fontSize: 13, lineHeight: 19, fontFamily: font.regular },
  message: { flexDirection: 'row', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, marginBottom: 6 },
  messageCopy: { flex: 1 },
  messageText: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  messageAction: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  messageActionText: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
  job: { paddingVertical: 12, borderBottomWidth: 1, gap: 5 },
  jobHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  jobIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  jobTitleBox: { flex: 1, minWidth: 0 },
  jobCode: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
  jobType: { fontSize: 13, lineHeight: 18, fontFamily: font.regular },
  money: { maxWidth: '44%', overflow: 'hidden', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10, fontSize: 14, lineHeight: 19, fontFamily: font.bold, fontVariant: ['tabular-nums'] },
  route: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 25, paddingLeft: 12 },
  routeLine: { width: 2, height: 12, marginHorizontal: 4 },
  routeDot: { width: 10, height: 10, borderWidth: 2, borderRadius: 5, marginHorizontal: 1 },
  routeText: { flex: 1, fontSize: 13, lineHeight: 19, fontFamily: font.regular },
  jobFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 3, gap: 10 },
  cash: { borderRadius: 8, paddingHorizontal: 9, paddingVertical: 5 },
  cashText: { fontSize: 13, lineHeight: 18, fontFamily: font.bold },
  accept: { minWidth: 96, minHeight: 44, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  acceptText: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
  footer: { gap: 7, borderTopWidth: 1, paddingTop: 8 },
  permission: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, borderRadius: 12 },
  permissionText: { flex: 1, fontSize: 13, lineHeight: 18, fontFamily: font.regular },
  permissionAction: { minHeight: 44, justifyContent: 'center', fontSize: 13, lineHeight: 18, fontFamily: font.bold },
  primary: { minHeight: 50, borderRadius: 15, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  primaryText: { fontSize: 16, lineHeight: 23, fontFamily: font.bold },
  webLink: { minHeight: 44, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 12 },
  webLinkText: { fontSize: 14, lineHeight: 20, fontFamily: font.bold },
});
