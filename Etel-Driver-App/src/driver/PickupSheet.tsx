import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { ActiveRide } from '../types/ride';
import { Gold, Icon, Link, Say } from './Bits';
import { firstName, needsPin, waitText } from './rideLogic';
import type { RideFlow } from './useRideFlow';

export interface PickupProps {
  flow: RideFlow;
  ride: ActiveRide;
  away: { km: number; min: number } | null;
  onCall: () => void;
  onChat: () => void;
}
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'];

// Going to pickup (approved picture driver-1, number 4), then the PIN page (ND3).
export default function PickupSheet(props: PickupProps) {
  return props.flow.view === 'pin' ? <Pin {...props} /> : <Pickup {...props} />;
}

function Pickup({ flow, ride, away, onCall, onChat }: PickupProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const name = firstName(ride.passenger_name, t('the rider'));
  const booked = typeof ride.booked_by === 'string' && ride.booked_by ? `${t('Booked by')} ${ride.booked_by}` : '';
  const act = (icon: Icon, label: string, onPress: () => void, off = false) => (
    <Pressable onPress={onPress} disabled={off || !!flow.busy} accessibilityRole="button" style={[styles.act, { borderColor: p.border }, off && styles.off]}>
      <Ionicons name={icon} size={20} color={p.text} />
      <Text style={[styles.actT, { color: p.text }]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
  const pin = needsPin(ride);
  return (
    <View style={styles.body}>
      <View>
        <Text style={[styles.h2, { color: p.text }]}>{t('Pick up {n}').replace('{n}', name)}</Text>
        <Text style={[styles.sub, { color: p.textSecondary }]}>{[ride.pickup_address, away ? `${away.km.toFixed(1)} ${t('km')}` : '', away ? `${away.min} ${t('min')}` : ''].filter(Boolean).join(' · ')}</Text>
        {booked ? <Text style={[styles.sub, { color: p.textSecondary }]}>{booked}</Text> : null}
      </View>
      {flow.say ? <Say text={flow.say.text} bad={flow.say.bad} /> : null}
      <View style={styles.acts}>
        {act('call-outline', 'Call', onCall, !ride.passenger_phone)}
        {act('chatbox-outline', 'Message', onChat)}
        {act('close', 'Cancel', flow.cancel)}
      </View>
      {pin ? <Gold icon="checkmark" label="I have arrived" onPress={flow.arrive} busy={flow.busy === 'cancel'} />
        : <Gold icon="arrow-forward" label={flow.busy === 'start' ? 'Starting' : 'Start trip'} onPress={() => flow.start(false)} busy={!!flow.busy} />}
    </View>
  );
}

function Pin({ flow, ride }: PickupProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const { digits, busy, locked } = flow;
  return (
    <View style={styles.body}>
      <View style={styles.head}>
        <Pressable onPress={flow.leavePin} disabled={!!busy} accessibilityRole="button" accessibilityLabel={t('Back')} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={p.text} />
        </Pressable>
        <View style={styles.flex}>
          <Text style={[styles.h2, { color: p.text }]}>{t('Ask {n} for the trip PIN').replace('{n}', firstName(ride.passenger_name, t('the rider')))}</Text>
          <View style={styles.wait}>
            <Ionicons name="time-outline" size={16} color={p.textSecondary} />
            <Text style={[styles.sub, { color: p.textSecondary }]}>{`${t('Waiting')} ${waitText(now - flow.arrived)}`}</Text>
          </View>
        </View>
      </View>
      <View style={styles.boxes} accessible accessibilityLabel={`PIN, ${digits.length} ${t('digits entered')}`} accessibilityLiveRegion="polite">
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.box, { borderColor: p.border }, i === digits.length && !locked && { borderColor: p.blue, borderWidth: 2 }]}>
            <Text style={[styles.digit, { color: p.text }]}>{digits.charAt(i)}</Text>
          </View>
        ))}
      </View>
      {flow.say ? <Say text={flow.say.text} bad={flow.say.bad} /> : null}
      {locked ? null : (
        <View style={styles.pad}>
          {KEYS.map((k, i) => k === '' ? <View key={i} style={styles.key} /> : (
            <Pressable key={i} onPress={() => flow.key(k)} accessibilityRole="button" accessibilityLabel={k === 'del' ? t('Delete digit') : k} style={({ pressed }) => [styles.key, { backgroundColor: pressed ? p.border : p.surfaceAlt }]}>
              {k === 'del' ? <Ionicons name="backspace-outline" size={22} color={p.text} /> : <Text style={[styles.keyT, { color: p.text }]}>{k}</Text>}
            </Pressable>
          ))}
        </View>
      )}
      {locked ? <Link label="Cancel this ride" onPress={flow.cancel} /> : (
        <View>
          <Gold label={busy === 'start' ? 'Starting' : 'Start trip'} onPress={() => flow.start(true)} busy={busy === 'start'} off={digits.length < 4} />
          <View style={styles.centre}><Link label="No PIN for this trip? Start without it" onPress={() => flow.start(false)} /></View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 12 },
  flex: { flex: 1 },
  h2: { fontSize: 24, lineHeight: 34, fontFamily: font.bold },
  sub: { fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  acts: { flexDirection: 'row', gap: 8 },
  act: { flex: 1, minHeight: 56, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4 },
  actT: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  off: { opacity: 0.45 },
  head: { flexDirection: 'row', alignItems: 'flex-start' },
  backBtn: { width: 44, height: 44, marginLeft: -12, marginTop: -4, alignItems: 'center', justifyContent: 'center' },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  boxes: { flexDirection: 'row', justifyContent: 'center', gap: 10 },
  box: { width: 56, height: 64, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 32, lineHeight: 42, fontFamily: font.bold },
  pad: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  key: { width: '32%', height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  keyT: { fontSize: 20, lineHeight: 28, fontFamily: font.bold },
  centre: { alignItems: 'center', marginBottom: -8 },
});
