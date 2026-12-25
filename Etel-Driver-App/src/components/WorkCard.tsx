import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { workCounts } from '../hub/home';
import SlideToConfirm from './SlideToConfirm';

interface Props {
  working: boolean;                 // driver, courier or service giver
  online: boolean;
  busy: boolean;
  where: string[];                  // the companies the last slide put online
  counts: { trips: number; requests: number; orders: number; deliveries: number } | null; // null until the server answered
  onOnline: () => void;
  onOffline: () => void;
}

// The navy card of people who work (approved pictures A6 and A7): offline or online, the real counts, one slide.
export default function WorkCard({ working, online, busy, where, counts, onOnline, onOffline }: Props) {
  const { p } = useTheme();
  const words = !working
    ? online
      ? 'The golden light shows while you use other apps, with your real counts (your own trips and orders).'
      : 'Your account is not a driver, courier or service giver, so the golden light counts only your own live trip and your orders on the way.'
    : online
      ? where.length
        ? translate('Online in') + ': ' + where.map((w) => translate(w)).join(', ')
        : 'The golden ETEL light shows while you use other apps.'
      : 'One slide puts you online in every ETEL company you belong to.';
  const title = online ? 'You are online' : working ? 'You are offline' : 'Try going online';

  return (
    <View style={[styles.card, { backgroundColor: p.navy }]}>
      <View style={styles.head}>
        <View style={[styles.dot, { backgroundColor: online ? '#4CC796' : '#8F99AD' }]} />
        <Text style={styles.title}>{title}</Text>
      </View>
      <Text style={styles.sub}>{words}</Text>
      {online && working && counts ? (
        <View style={styles.counts}>
          {workCounts(counts).map((c) => (
            <View key={c.label} style={styles.count}>
              <Text style={[styles.number, { color: p.goldFill }]}>{c.value}</Text>
              <Text style={styles.label}>{c.label}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={styles.slider}>
        {busy ? (
          <ActivityIndicator color={p.goldFill} />
        ) : online ? (
          <SlideToConfirm key="offline" label={translate('Slide to go offline')} onConfirm={onOffline}
            trackColor="rgba(255,255,255,0.10)" thumbColor="#C0362C" iconColor="#FFFFFF" textColor="#FFFFFF" fontFamily={font.bold} />
        ) : (
          <SlideToConfirm key="online" label={translate('Slide to go online')} onConfirm={onOnline}
            trackColor="rgba(255,255,255,0.10)" thumbColor={p.goldFill} iconColor={p.onGold} textColor="#FFFFFF" fontFamily={font.bold} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 22, padding: 18, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(246,194,43,0.35)' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  title: { color: '#FFFFFF', fontSize: 20, lineHeight: 30, fontFamily: font.bold },
  sub: { color: '#C9D0E0', fontSize: 14, lineHeight: 21, marginTop: 4, fontFamily: font.regular },
  counts: { flexDirection: 'row', gap: 10, marginTop: 14 },
  count: { flex: 1 },
  number: { fontSize: 26, lineHeight: 34, fontFamily: font.bold },
  label: { color: '#C9D0E0', fontSize: 14, lineHeight: 21, fontFamily: font.regular },
  slider: { minHeight: 60, justifyContent: 'center', marginTop: 14 },
});
