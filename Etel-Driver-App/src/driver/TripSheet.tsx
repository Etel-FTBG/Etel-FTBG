import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { ActiveRide } from '../types/ride';
import { Act, Gold, Link, Money, Quiet, Say } from './Bits';
import { birr } from './homeLogic';
import { firstName, keepOf, waitText } from './rideLogic';
import { fareRows, kmText, placeName, priceNow, toCollect, tripMs } from './tripLogic';
import { steady } from './useDriverHome';
import type { RideFlow } from './useRideFlow';
import type { TripFlow } from './useTripFlow';

interface TripProps {
  trip: TripFlow;
  flow: RideFlow; // Cancel is the same as while going to pickup
  ride: ActiveRide;
  at: number; // when the last answer of the server came (steady())
  onCall: () => void;
  onChat: () => void;
  unread: number;
  onGroup: () => void;
  onProblem: () => void;
}

// On a trip (approved picture ND4), "Is the trip finished?", and the money after End trip (ND5). The gold button is TripFoot: it never scrolls away.
export default function TripSheet(props: TripProps) {
  return props.trip.asking ? <Still {...props} /> : props.ride.status === 'arrived' ? <Pay {...props} /> : <Running {...props} />;
}

export function TripFoot({ trip }: { trip: TripFlow }) {
  const { busy, way } = trip;
  if (trip.asking) return (
    <View style={styles.foot}>
      <Gold icon="checkmark" label="Yes, end the trip" onPress={trip.endNow} busy={busy === 'end'} />
      <Quiet label={busy === 'still' ? 'Sending' : 'No, I am waiting'} onPress={trip.still} busy={!!busy} />
    </View>
  );
  if (trip.running) return <Gold icon="checkmark" label={busy === 'end' ? 'Ending the trip' : 'End trip'} onPress={trip.end} busy={!!busy} />;
  if (way === 'app' || !trip.trip) return null; // the payment of the rider closes it
  return <Gold icon="cash-outline" label={busy === 'cash' ? 'Sending' : toCollect(trip.trip) === 0 ? 'Finish the trip' : 'Cash received'} onPress={trip.cash} busy={!!busy} />;
}

function useSeconds() {
  const [now, setNow] = useState(steady());
  useEffect(() => {
    const timer = setInterval(() => setNow(steady()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function Tiles({ trip, ride, at }: { trip: TripFlow; ride: ActiveRide; at: number }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const now = useSeconds();
  const price = priceNow(ride);
  const cell = (label: string, value: React.ReactNode, first = false) => (
    <View style={[styles.kpi, !first && { borderLeftWidth: 1, borderLeftColor: p.border }]}>
      <Text style={[styles.sub, { color: p.textSecondary }]} numberOfLines={1}>{label}</Text>
      {value}
    </View>
  );
  const n = (text: string) => <Text style={[styles.kpiN, { color: p.text }]} numberOfLines={1}>{text}</Text>;
  return (
    <View style={[styles.kpis, { borderColor: p.border }]}>
      {cell('Time', n(waitText(tripMs(ride, at, now, trip.firstAt, Date.now()))), true)}
      {cell('Distance', n(`${kmText(ride)} ${t('km')}`))}
      {cell(price.label, <Text style={[styles.kpiN, styles.money, { color: p.moneyText, backgroundColor: p.moneyBg }]} numberOfLines={1}>{price.value === null ? '-' : birr(price.value)}</Text>)}
    </View>
  );
}

function Details({ trip, ride }: { trip: TripFlow; ride: ActiveRide }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const rows = fareRows(ride);
  if (!rows.length) return null;
  return (
    <View>
      <Link label={trip.details ? 'Hide price details' : 'Show price details'} onPress={trip.toggleDetails} />
      {trip.details ? rows.map((r) => <Row key={r.label} label={r.label} note={r.note.replace('km', t('km')).replace('min', t('min'))} value={r.etb.toFixed(2)} />) : null}
      {trip.details && Number(ride.agreed_fare) > 0 ? <Text style={[styles.sub, { color: p.textSecondary }]}>You agreed on a price. The rider pays that price.</Text> : null}
    </View>
  );
}
function Row({ label, note, value }: { label: string; note?: string; value: string }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.row, { borderBottomColor: p.border }]}>
      <Text style={[styles.rowT, { color: p.textSecondary }]}>{note ? `${t(label)}, ${note}` : t(label)}</Text>
      <Text style={[styles.rowN, { color: p.text }]}>{value}</Text>
    </View>
  );
}

function Running({ trip, flow, ride, at, onCall, onChat, unread, onGroup, onProblem }: TripProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const { line } = trip;
  const place = placeName(ride.dropoff_address);
  const colour = line.tone === 'ok' ? p.ok : line.tone === 'bad' ? p.danger : p.warnText;
  const said = trip.say || flow.say;
  const waiting = !!ride.wait_active;
  const waited = Number(ride.wait_minutes) || 0;
  return (
    <View style={styles.body}>
      <View>
        <Text style={[styles.h2, { color: p.text }]} numberOfLines={2}>{place ? t('To {n}').replace('{n}', place) : t('Trip without a drop-off')}</Text>
        <View style={styles.gps} accessibilityLiveRegion="polite">
          <View style={[styles.dot, { backgroundColor: colour }]} />
          <Text style={[styles.gpsT, { color: colour }]}>{t(line.text).replace('{n}', String(line.n))}</Text>
        </View>
      </View>
      {said ? <Say text={said.text} bad={said.bad} /> : null}
      <Tiles trip={trip} ride={ride} at={at} />
      <View style={[styles.wait, { borderColor: waiting ? p.blue : p.border }]}>
        <View style={styles.flex}>
          <Text style={[styles.sub, { color: p.textSecondary }]}>Waiting for the rider</Text>
          <Text style={[styles.strong, { color: p.text }]}>{waiting || waited > 0 ? waitText(waited * 60000) : t('Not waiting')}</Text>
        </View>
        <Pressable onPress={trip.wait} disabled={!!trip.busy} accessibilityRole="button" style={[styles.waitB, { borderColor: p.border }, !!trip.busy && styles.off]}>
          <Ionicons name={waiting ? 'pause' : 'time-outline'} size={18} color={p.text} />
          <Text style={[styles.waitT, { color: p.text }]}>{waiting ? 'Stop waiting' : 'Start waiting'}</Text>
        </Pressable>
      </View>
      <View style={styles.acts}>
        <Act icon="call-outline" label="Call" onPress={onCall} off={!ride.passenger_phone || !!trip.busy} />
        <Act icon="chatbox-outline" label="Message" onPress={onChat} off={!!trip.busy} n={unread} />
        <Act icon="close" label="Cancel" onPress={flow.cancel} off={!!trip.busy || !!flow.busy} />
      </View>
      <Details trip={trip} ride={ride} />
      {trip.way === 'group' ? <Link label="Riders and what each one pays" onPress={onGroup} /> : null}
      <Link label="Report a problem" onPress={onProblem} />
    </View>
  );
}

function Still({ trip, ride }: TripProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const price = priceNow(ride);
  return (
    <View style={styles.body} accessibilityLiveRegion="assertive">
      <View>
        <Text style={[styles.h2, { color: p.text }]}>Is the trip finished?</Text>
        <Text style={[styles.sub, { color: p.textSecondary }]}>{t('The car has not moved for {n} minutes.').replace('{n}', String(Number(ride.still_minutes) || 10))}</Text>
      </View>
      {trip.say ? <Say text={trip.say.text} bad={trip.say.bad} /> : null}
      <View>
        <Row label="Rider" value={firstName(ride.passenger_name, t('the rider'))} />
        <Row label="Distance" value={`${kmText(ride)} ${t('km')}`} />
        <Row label={price.label} value={price.value === null ? '-' : 'ETB ' + birr(price.value)} />
      </View>
    </View>
  );
}

function Stars({ trip, name }: { trip: TripFlow; name: string }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const on = trip.done ? trip.done.stars : trip.stars;
  return (
    <View>
      <Text style={[styles.strong, { color: p.text }]}>{t('How was {n}?').replace('{n}', name)}</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => trip.rate(i)} accessibilityRole="button" accessibilityState={{ selected: i <= on }} accessibilityLabel={`${i} ${t('stars')}`} style={styles.star}>
            <Ionicons name={i <= on ? 'star' : 'star-outline'} size={32} color={i <= on ? p.goldFill : p.textMuted} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Pay({ trip, flow, ride, at, onCall, onChat, unread, onGroup }: TripProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const name = firstName(ride.passenger_name, t('the rider'));
  const amount = toCollect(ride);
  const total = Number(ride.fare_final) || 0;
  const min = Math.max(1, Math.round(tripMs(ride, at, at, trip.firstAt, Date.now()) / 60000));
  const promo = Number(ride.promo_discount) > 0;
  const keep = promo || trip.way === 'group' ? null : keepOf(total, flow.share);
  return (
    <View style={styles.body}>
      <View>
        <Text style={[styles.sub, { color: p.textSecondary }]}>{`${t('Trip done')}. ${min} ${t('min')}, ${(Number(ride.distance_km) || 0).toFixed(1)} ${t('km')}`}</Text>
        <View style={styles.collect} accessible accessibilityLiveRegion="polite">
          <Text style={[styles.h2, { color: p.text }]}>{trip.way === 'app' ? t('Waiting for {n} to pay').replace('{n}', name) : t('Collect')}</Text>
          <Text style={[styles.h2, styles.money, { color: p.moneyText, backgroundColor: p.moneyBg }]}>{'ETB ' + (amount === null ? '-' : birr(amount))}</Text>
          {trip.way === 'app' ? null : <Text style={[styles.h2, { color: p.text }]}>{t('in cash')}</Text>}
        </View>
      </View>
      {trip.say ? <Say text={trip.say.text} bad={trip.say.bad} /> : null}
      <View>
        <Row label="Trip price" value={total.toFixed(2)} />
        <Row label="Waiting, in the price" value={(Number(ride.fare_wait) || 0).toFixed(2)} />
        {keep === null ? null : <Row label="You keep" value={'ETB ' + birr(keep)} />}
      </View>
      {promo ? <Say text="The rider used a promo code. Collect the amount shown. Etel pays the discount to your Etel money balance." /> : null}
      {trip.way === 'app' ? <Text style={[styles.sub, { color: p.textSecondary }]}>The rider pays in the ETEL app. This page closes by itself.</Text> : null}
      {trip.way === 'group' ? <Link label="Riders and what each one pays" onPress={onGroup} /> : null}
      <Stars trip={trip} name={name} />
      <View style={styles.acts}>
        <Act icon="call-outline" label="Call" onPress={onCall} off={!ride.passenger_phone || !!trip.busy} />
        <Act icon="chatbox-outline" label="Message" onPress={onChat} off={!!trip.busy} n={unread} />
      </View>
    </View>
  );
}

// The trip is closed. It leaves by itself after some seconds.
export function TripDone({ trip }: { trip: TripFlow }) {
  const { p } = useTheme();
  const d = trip.done;
  if (!d) return null;
  return (
    <View style={styles.body} accessibilityLiveRegion="assertive">
      <Text style={[styles.h2, { color: p.text }]}>Trip finished</Text>
      <View style={styles.collect}>
        {d.amount === null ? null : <Money n={d.amount} />}
        <Text style={[styles.sub, { color: p.textSecondary }]}>{d.cash ? 'You got the cash.' : 'The trip is paid or closed.'}</Text>
      </View>
      <Stars trip={trip} name={d.name} />
      <Gold label="OK" onPress={trip.closeDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  foot: { gap: 8 },
  flex: { flex: 1 },
  h2: { fontSize: 24, lineHeight: 34, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  strong: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  gps: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  gpsT: { flex: 1, fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  kpis: { flexDirection: 'row', borderWidth: 1, borderRadius: 14 },
  kpi: { flex: 1, paddingHorizontal: 10, paddingVertical: 8 },
  kpiN: { fontSize: 18, lineHeight: 27, fontFamily: font.bold, alignSelf: 'flex-start' },
  money: { borderRadius: 8, paddingHorizontal: 8, overflow: 'hidden' },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 14, paddingLeft: 12, paddingRight: 6, paddingVertical: 6 },
  waitB: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 6 },
  waitT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  off: { opacity: 0.45 },
  acts: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  rowT: { flexShrink: 1, fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  rowN: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  collect: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4 },
  stars: { flexDirection: 'row', justifyContent: 'space-between', maxWidth: 300 },
  star: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
