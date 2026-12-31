import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { NearbyRideRequest } from '../types/ride';
import { Gold, Icon, Link, Money, Quiet, Ring, Say } from './Bits';
import { birr, WebPage } from './homeLogic';
import type { GroupTag } from './offersLogic';
import { askPrice, canCounter, firstName, initials, keepOf, payWord, ringPart, secondsNow, shortName, tripMin, vehicleWord } from './rideLogic';
import { steady } from './useDriverHome';
import type { RideFlow } from './useRideFlow';

// A new ride (approved picture ND2): the time left, the price, the way, the rider, Decline and Accept. Also the counter-offer and "gone".
export default function RequestSheet({ flow, at, vehicle, group, onPage }: { flow: RideFlow; at: number; vehicle: unknown; group: GroupTag | null; onPage: (page: WebPage) => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const [now, setNow] = useState(steady());
  useEffect(() => {
    setNow(steady());
    const timer = setInterval(() => setNow(steady()), 500);
    return () => clearInterval(timer);
  }, [at]);

  if (flow.gone) {
    return (
      <View style={styles.body} accessibilityLiveRegion="assertive">
        <Text style={[styles.h2, { color: p.text }]}>{flow.gone.title}</Text>
        <Text style={[styles.sub, { color: p.textSecondary }]}>{flow.gone.text}</Text>
        {flow.more > 0 ? <Gold icon="eye-outline" label="See the next ride" onPress={flow.next} /> : <Gold label="OK" onPress={flow.close} />}
        {flow.more > 0 ? <Quiet label="Close" onPress={flow.close} /> : null}
      </View>
    );
  }
  const r = flow.req;
  if (!r) return null;
  const left = secondsNow(flow.left, at, now);
  const fare = askPrice(r);
  if (flow.price) return <Counter flow={flow} r={r} left={left} onPage={onPage} />;

  const keep = keepOf(fare, flow.share);
  const pay = payWord(r.payment_method);
  const mine = Number(r.my_counter) > 0;
  const stars = Number(r.rider_rating) || 0;
  const trips = Number(r.rider_trips) || 0;
  const tiles: [string, string][] = [
    ['To pickup', `${(Number(r.distance_from_driver_km) || 0).toFixed(1)} ${t('km')}`],
    ['Trip', `${(Number(r.distance_km) || 0).toFixed(1)} ${t('km')}`],
    ['Time', `~${tripMin(r.distance_km)} ${t('min')}`],
  ];
  const under = [pay ? t(pay) : '', keep === null ? '' : `${t('You keep')} ETB ${birr(keep)}`].filter(Boolean).join(' · ');
  return (
    <View style={styles.body}>
      <View style={styles.top}>
        <Ring part={ringPart(left, flow.firstLeft)} left={left} label={left === null ? t('New ride') : `${t('Seconds left:')} ${left}`} />
        <View style={styles.flex}>
          <View style={styles.wrap}>
            <Text style={[styles.sub, { color: p.textSecondary }]}>{[t('New ride'), vehicleWord(vehicle) && t(vehicleWord(vehicle))].filter(Boolean).join(' · ')}</Text>
            {Number(r.rider_offer) > 0 ? <Text style={[styles.tag, { color: p.blueText, backgroundColor: p.blueBg }]}>Rider offer</Text> : null}
          </View>
          <Money n={fare} big />
          {under ? <Text style={[styles.sub, { color: p.textSecondary }]}>{under}</Text> : null}
        </View>
      </View>
      {flow.say ? <Note flow={flow} onPage={onPage} /> : null}
      {group ? <Say text={[t('Group trip: {n} riders share this fare (ETB {x} each)').replace('{n}', String(group.riders)).replace('{x}', birr(group.share)), Number(group.drops) > 1 ? `${group.drops} ${t('drop-offs')}` : ''].filter(Boolean).join(' · ')} /> : null}
      <View style={[styles.kpis, { borderColor: p.border }]}>
        {tiles.map(([label, value], i) => (
          <View key={label} style={[styles.kpi, i > 0 && { borderLeftWidth: 1, borderLeftColor: p.border }]}>
            <Text style={[styles.sub, { color: p.textSecondary }]} numberOfLines={1}>{label}</Text>
            <Text style={[styles.kpiN, { color: p.text }]} numberOfLines={1}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={[styles.way, { borderColor: p.border }]}>
        <Stop text={r.pickup_address || t('Pickup')} from />
        <View style={[styles.rule, { backgroundColor: p.border }]} />
        <Stop text={r.dropoff_address || t('Drop-off')} />
      </View>
      <View style={styles.rider}>
        <View style={[styles.av, { backgroundColor: p.blueBg }]}>
          <Text style={[styles.avT, { color: p.blueText }]}>{initials(r.passenger_name)}</Text>
        </View>
        <Text style={[styles.sub, styles.shrink, { color: p.textSecondary }]} numberOfLines={1}>{[shortName(r.passenger_name, t('Rider')), r.booked_by ? `${t('Booked by')} ${r.booked_by}` : ''].filter(Boolean).join(' · ')}</Text>
        {stars > 0 ? <Fact icon="star-outline" text={stars.toFixed(1)} /> : null}
        {trips > 0 ? <Text style={[styles.sub, { color: p.textSecondary }]}>{`${trips} ${t('trips')}`}</Text> : null}
        <View style={styles.flex} />
        {canCounter(r) ? <Link label={mine ? 'Change' : 'Counter-offer'} onPress={flow.openPrice} /> : null}
      </View>
      {mine ? <Say text={`${t('Your counter-offer')} ETB ${birr(r.my_counter)} · ${t('waiting for the rider')}`} /> : null}
      <View style={styles.two}>
        <View style={styles.small}><Quiet label="Decline" onPress={flow.decline} busy={!!flow.busy} /></View>
        <View style={styles.flex}><Gold label={flow.busy === 'accept' ? 'Accepting' : 'Accept'} onPress={flow.accept} busy={flow.busy === 'accept'} off={left === 0} /></View>
      </View>
      {flow.more > 0 ? <View style={styles.centre}><Link label={flow.more === 1 ? t('See 1 more ride') : `${t('See the next ride')} (${flow.more})`} onPress={flow.next} /></View> : null}
    </View>
  );
}

function Note({ flow, onPage }: { flow: RideFlow; onPage: (page: WebPage) => void }) {
  if (!flow.say) return null;
  return (
    <View>
      <Say text={flow.say.text} bad={flow.say.bad} />
      {flow.say.pay ? <Link label="Pay now" onPress={() => onPage('topup')} /> : null}
    </View>
  );
}
function Fact({ icon, text }: { icon: Icon; text: string }) {
  const { p } = useTheme();
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={16} color={p.textSecondary} />
      <Text style={[styles.sub, { color: p.textSecondary }]}>{text}</Text>
    </View>
  );
}
function Stop({ text, from }: { text: string; from?: boolean }) {
  const { p } = useTheme();
  return (
    <View style={styles.stop}>
      <View style={from ? [styles.dotA, { borderColor: p.blue }] : [styles.dotB, { backgroundColor: p.text }]} />
      <Text style={[styles.stopT, { color: p.text }]} numberOfLines={2}>{text}</Text>
    </View>
  );
}

// The rider offered a price; the driver asks for more, once. The rider chooses.
function Counter({ flow, r, left, onPage }: { flow: RideFlow; r: NearbyRideRequest; left: number | null; onPage: (page: WebPage) => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const round = (icon: Icon, label: string, way: 1 | -1) => (
    <Pressable onPress={() => flow.step(way)} disabled={!!flow.busy} accessibilityRole="button" accessibilityLabel={t(label)} style={[styles.round, { borderColor: p.border, backgroundColor: p.surface }]}>
      <Ionicons name={icon} size={24} color={p.text} />
    </Pressable>
  );
  const keep = keepOf(flow.price, flow.share);
  return (
    <View style={styles.body}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <Text style={[styles.h2, { color: p.text }]}>Your counter-offer</Text>
          <Text style={[styles.sub, { color: p.textSecondary }]}>{`${firstName(r.passenger_name, t('The rider'))} · ${t("Rider's offer")} ETB ${birr(r.rider_offer)}`}</Text>
        </View>
        <Ring part={ringPart(left, flow.firstLeft)} left={left} label={`${t('Seconds left:')} ${left ?? '-'}`} />
      </View>
      <View style={styles.stepper}>
        {round('remove', '5 birr less', -1)}
        <View accessibilityLiveRegion="polite"><Money n={flow.price} big /></View>
        {round('add', '5 birr more', 1)}
      </View>
      <Text style={[styles.sub, styles.mid, { color: p.textSecondary }]}>{[`${t('Highest price you can ask')} ETB ${birr(r.offer_max)}`, keep === null ? '' : `${t('You keep')} ETB ${birr(keep)}`].filter(Boolean).join('\n')}</Text>
      {flow.say ? <Note flow={flow} onPage={onPage} /> : null}
      <View style={styles.two}>
        <View style={styles.small}><Quiet label="Back" onPress={flow.closePrice} busy={!!flow.busy} /></View>
        <View style={styles.flex}><Gold label={flow.busy === 'counter' ? 'Sending' : 'Send counter-offer'} onPress={flow.sendPrice} busy={flow.busy === 'counter'} off={left === 0} /></View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  flex: { flex: 1 },
  shrink: { flexShrink: 1 },
  h2: { fontSize: 24, lineHeight: 34, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  mid: { textAlign: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  tag: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, borderRadius: 6, paddingHorizontal: 6, overflow: 'hidden' },
  kpis: { flexDirection: 'row', borderWidth: 1, borderRadius: 14 },
  kpi: { flex: 1, paddingHorizontal: 12, paddingVertical: 8 },
  kpiN: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  way: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 2 },
  rule: { height: 1, marginLeft: 26 },
  stop: { minHeight: 44, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 14 },
  stopT: { flex: 1, fontSize: 15, lineHeight: 22, fontFamily: font.bold },
  dotA: { width: 12, height: 12, borderRadius: 6, borderWidth: 3 },
  dotB: { width: 12, height: 12, borderRadius: 2 },
  rider: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  av: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  avT: { fontSize: 13, lineHeight: 20, fontFamily: font.bold },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  two: { flexDirection: 'row', gap: 10 },
  small: { width: '38%' },
  centre: { alignItems: 'center', marginVertical: -6 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  round: { width: 52, height: 52, borderRadius: 26, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
