import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { birr, Debt, debtView, hoursText, ratingText, WebPage } from './homeLogic';
import { Gold, Money, Quiet } from './Bits';
import { askPrice } from './rideLogic';
import type { HomeData } from './useDriverHome';

type Icon = keyof typeof Ionicons.glyphMap;
export interface HomeSheetProps {
  data: HomeData;
  busy: boolean; // go online or go offline is on its way
  onOnline: () => void;
  onOffline: () => void;
  onAreas: () => void;
  onAllow: () => void;
  onRetry: () => void;
  onRide: () => void; // see the new ride
  onPage: (page: WebPage) => void;
  fix: { title: string; sub: string } | null; // documents or details that the driver must fix
}

// What the driver owes Etel. Without onPay (the Money tab over the limit) the words and the button stand above and below it.
export function DebtCard({ debt, onPay }: { debt: Debt | null; onPay?: () => void }) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const d = debtView(debt);
  if (!d) return null;
  const colour = d.level === 'blocked' ? p.danger : d.level === 'warn' ? p.warnText : p.goldFill;
  const line = d.level === 'blocked' ? t('Cash trips are paused. Pay to take cash trips again. Wallet trips still come.')
    : lang === 'am' ? 'ETB ' + birr(d.limit) + ' ሲደርስ፣ እስኪከፍሉ ድረስ የጥሬ ገንዘብ ጉዞዎች ይቆማሉ።' : 'At ETB ' + birr(d.limit) + ', cash trips pause until you pay.';
  return (
    <View style={[styles.card, { borderColor: p.border }]}>
      <View style={styles.between}>
        <Text style={[styles.strong, { color: p.text }]}>You owe Etel</Text>
        <View style={styles.owed}>
          <Money n={d.owed} />
          <Text style={[styles.sub, { color: p.textSecondary }]}>{'/ ' + birr(d.limit)}</Text>
        </View>
      </View>
      <View style={[styles.track, { backgroundColor: p.surfaceAlt }]}>
        <View style={[styles.fill, { width: `${Math.round(d.part * 100)}%`, backgroundColor: colour }]} />
      </View>
      {onPay ? <View style={styles.between}>
        <Text style={[styles.small, { color: p.textSecondary }]}>{line}</Text>
        {d.pay ? (
          <Pressable onPress={onPay} accessibilityRole="button" style={styles.link}>
            <Text style={[styles.linkT, { color: p.blueText }]}>Pay now</Text>
          </Pressable>
        ) : null}
      </View> : <View style={styles.end} />}
    </View>
  );
}

// The sheet on the map: offline, online (with a new ride), in a trip, or a problem.
export default function HomeSheet({ data, busy, onOnline, onOffline, onAreas, onAllow, onRetry, onRide, onPage, fix }: HomeSheetProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const { driver, state } = data;

  if (data.problem && !driver) {
    return (
      <View style={styles.body}>
        <Text style={[styles.h2, { color: p.text }]}>{data.away ? 'You are on a trip' : 'Your Driver page is not ready'}</Text>
        <Text style={[styles.sub, { color: p.textSecondary }]}>{data.away ? 'No internet. Keep driving. Your way is saved on this phone. The trip shows here when the internet is back.' : data.problem}</Text>
        <Gold label="Try again" onPress={onRetry} />
        <Quiet label="Open the web Driver" onPress={() => onPage('requests')} />
      </View>
    );
  }
  if (!driver || state === 'loading') return <View style={styles.body}><ActivityIndicator color={p.gold} size="large" style={styles.load} /></View>;

  const noGps = data.mayRead === false ? (
    <View style={[styles.note, { backgroundColor: p.warnBg }]}>
      <Ionicons name="location-outline" size={20} color={p.warnText} />
      <Text style={[styles.noteT, { color: p.text }]}>Location is off. Riders cannot find you.</Text>
      <Pressable onPress={onAllow} accessibilityRole="button" style={styles.link}>
        <Text style={[styles.linkT, { color: p.blueText }]}>Turn on</Text>
      </Pressable>
    </View>
  ) : null;

  const toFix = fix ? (
    <Pressable onPress={() => onPage('profile')} accessibilityRole="button" style={[styles.note, styles.fix, { backgroundColor: p.warnBg }]}>
      <Ionicons name="alert-circle-outline" size={20} color={p.warnText} />
      <View style={styles.flex}>
        <Text style={[styles.linkT, { color: p.text }]}>{fix.title}</Text>
        <Text style={[styles.small, { color: p.text }]} numberOfLines={2}>{fix.sub}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={p.warnText} />
    </Pressable>
  ) : null;

  if (state === 'online') {
    const n = data.rides.length;
    const ride = data.rides[0];
    const km = Number(ride?.distance_from_driver_km) || 0;
    return (
      <View style={styles.body}>
        {n ? (
          <View style={[styles.card, styles.ride, { borderColor: p.gold, backgroundColor: p.tint }]} accessibilityLiveRegion="assertive">
            <View style={styles.between}>
              <Text style={[styles.h3, { color: p.text }]}>{n === 1 ? '1 new ride' : `${n} ${t('new rides')}`}</Text>
              <Money n={askPrice(ride)} />
            </View>
            <Text style={[styles.sub, { color: p.textSecondary }]}>{`${km.toFixed(1)} ${t('km')} ${t('to pickup')}`}</Text>
            <Gold icon="eye-outline" label="See ride" onPress={onRide} />
          </View>
        ) : (
          <View>
            <Text style={[styles.h2, { color: p.text }]}>Looking for trips</Text>
            <Text style={[styles.sub, { color: p.textSecondary }]}>You are online. Requests near you show here.</Text>
          </View>
        )}
        {noGps}
        {toFix}
        {data.code ? (
          <Pressable onPress={() => onPage('hail')} accessibilityRole="button" style={[styles.card, styles.codeRow, { borderColor: p.border }]}>
            <Ionicons name="qr-code-outline" size={24} color={p.textSecondary} />
            <View style={styles.flex}>
              <Text style={[styles.small, { color: p.textSecondary }]}>Your driver code</Text>
              <Text style={[styles.code, { color: p.text }]}>{data.code}</Text>
            </View>
            <Text style={[styles.linkT, { color: p.blueText }]}>Show QR</Text>
          </Pressable>
        ) : null}
        <View style={styles.chips}>
          <Chip icon="flame-outline" label="Busy areas" onPress={onAreas} />
          <Chip icon="people-outline" label="Post a group trip" onPress={() => onPage('group')} />
        </View>
        <DebtCard debt={data.debt} onPay={() => onPage('topup')} />
        <Quiet icon="close" label={busy ? 'Please wait' : 'Go offline'} onPress={onOffline} busy={busy} />
      </View>
    );
  }

  const cells: [string, string][] = [
    ['Trips', String(Number(driver.trips_today) || 0)],
    ['Online', data.hours === null ? '-' : hoursText(data.hours, t('h'))],
    ['Rating', ratingText(driver.rating)],
  ];
  return (
    <View style={styles.body}>
      <View style={styles.earn}>
        <View>
          <Text style={[styles.sub, { color: p.textSecondary }]}>Earned today</Text>
          <Money n={driver.earnings_today} big />
        </View>
        <Pressable onPress={() => onPage('money')} accessibilityRole="button" style={[styles.link, styles.details]}>
          <Text style={[styles.linkT, { color: p.blueText }]}>Details</Text>
          <Ionicons name="chevron-forward" size={16} color={p.blueText} />
        </Pressable>
      </View>
      <View style={[styles.kpis, { borderColor: p.border }]}>
        {cells.map(([label, value], i) => (
          <View key={label} style={[styles.kpi, i > 0 && { borderLeftWidth: 1, borderLeftColor: p.border }]}>
            <Text style={[styles.sub, { color: p.textSecondary }]} numberOfLines={1}>{label}</Text>
            <Text style={[styles.kpiN, { color: p.text }]} numberOfLines={1}>{value}</Text>
          </View>
        ))}
      </View>
      <DebtCard debt={data.debt} onPay={() => onPage('topup')} />
      {toFix}
      <Gold icon="flash-outline" label={busy ? 'Going online' : 'Go online'} onPress={onOnline} busy={busy} />
    </View>
  );
}

function Chip({ icon, label, onPress }: { icon: Icon; label: string; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.chip, { borderColor: p.border, backgroundColor: p.surface }]}>
      <Ionicons name={icon} size={18} color={p.blueText} />
      <Text style={[styles.sub, { color: p.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  flex: { flex: 1 },
  load: { marginVertical: 40 },
  h2: { fontSize: 24, lineHeight: 34, fontFamily: font.bold },
  h3: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  small: { fontSize: 13, lineHeight: 20, fontFamily: font.regular, flexShrink: 1 },
  strong: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  earn: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'flex-end' },
  linkT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  details: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  kpis: { flexDirection: 'row', borderWidth: 1, borderRadius: 14 },
  kpi: { flex: 1, paddingHorizontal: 12, paddingVertical: 8 },
  kpiN: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  card: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
  ride: { gap: 6, paddingVertical: 12 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  owed: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  track: { height: 6, borderRadius: 3, marginTop: 8, overflow: 'hidden' },
  end: { height: 6 },
  fill: { height: 6, borderRadius: 3 },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  code: { fontSize: 20, lineHeight: 30, fontFamily: font.bold, letterSpacing: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minHeight: 44, borderWidth: 1, borderRadius: 22, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  note: { borderRadius: 14, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  fix: { minHeight: 56, paddingVertical: 8 },
  noteT: { flex: 1, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
});
