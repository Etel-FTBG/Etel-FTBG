import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { Text, translate, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { Gold, Link, Quiet, Say } from './Bits';
import { Card, Choice, Field, Note, Section, styles as parts } from './MoneyParts';
import type { Hail } from './offerActions';
import { HAIL_KM, hailFailed, hailKm, hailLink, hailProblem } from './offersLogic';
import Page, { OverProps } from './Page';
import { qrRows } from './qr';
import type { Place } from './useDriverHome';

interface Props extends OverProps {
  code: string;
  place: Place | null;
  linking: boolean;
  onLink: (h: Hail, failed: (e: unknown) => void) => void;
  onPay: () => void;
  onBack: () => void;
}

// Street Hail: a rider scans or types the driver code, or the driver links a rider by phone number.
export default function CodePage({ top, hidden, code, place, linking, onLink, onPay, onBack }: Props) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const link = hailLink(code);
  const [who, setWho] = useState('');
  const [km, setKm] = useState('');
  const [open, setOpen] = useState(false);
  const [say, setSay] = useState<{ text: string; pay?: boolean } | null>(null);
  const go = () => {
    const wrong = hailProblem({ who, km, open, place });
    setSay(wrong ? { text: wrong } : null);
    if (!wrong && place) onLink({ phone: who, km: hailKm(km), open, lat: place.lat, lng: place.lng }, (e) => setSay(hailFailed(e)));
  };
  return (
    <Page top={top} hidden={hidden} title="Your driver code" onBack={onBack}>
      <Note>Riders you meet on the street scan this or type it, and the trip is linked to you.</Note>
      <View style={styles.centre}>
        <Qr text={link} />
        <Text style={[styles.code, { color: p.text }]} selectable>{code}</Text>
        <Text style={[parts.small, styles.mid, { color: p.textSecondary }]}>Riders scan this with the phone camera, or type the code in ETEL Ride.</Text>
      </View>
      <Quiet icon="share-social-outline" label="Share link" onPress={() => { Share.share({ message: `${translate('Link a trip with my ETEL driver code')}: ${code}\n${link}` }).catch(() => {}); }} />
      <Section>Link a rider by phone</Section>
      <Card>
        <Field label="Phone, Etel Code or EtelID of the rider" value={who} onChangeText={setWho} autoCapitalize="none" autoCorrect={false} editable={!linking} />
        <Text style={[parts.sub, { color: p.textSecondary }]}>Agreed distance</Text>
        <View style={parts.choices}>
          {HAIL_KM.map((n) => <Choice key={n} label={`${n} ${t('km')}`} on={!open && km === String(n)} onPress={() => { setOpen(false); setKm(String(n)); }} />)}
          <Choice label="Open trip" on={open} onPress={() => { setOpen(true); setKm(''); }} />
        </View>
        {open ? <Note>Open trip: the GPS meter counts the km as you drive.</Note>
          : <Field label="Other km" value={km} onChangeText={setKm} keyboardType="decimal-pad" maxLength={5} editable={!linking} />}
        {say ? <Say text={say.text} bad /> : null}
        {say?.pay ? <Link label="Pay now" onPress={onPay} /> : null}
        <Gold icon="link-outline" label={linking ? 'Linking' : 'Link the rider'} onPress={go} busy={linking} />
      </Card>
    </Page>
  );
}

const CELL = 7;
// Always dark on white with a white edge, also in dark mode: a camera needs it.
function Qr({ text }: { text: string }) {
  const { t } = useLanguage();
  const lines = useMemo(() => (qrRows(text) || []).map((row) => row.reduce<{ on: boolean; n: number }[]>((out, on) => {
    const last = out[out.length - 1];
    if (last && last.on === on) last.n++; else out.push({ on, n: 1 });
    return out;
  }, [])), [text]);
  if (!lines.length) return null; // the code itself is still there
  return (
    <View style={styles.qr} accessible accessibilityRole="image" accessibilityLabel={t('QR of your driver code')}>
      {lines.map((row, i) => (
        <View key={i} style={styles.line}>
          {row.map((x, j) => <View key={j} style={{ width: x.n * CELL, height: CELL, backgroundColor: x.on ? '#061230' : '#FFFFFF' }} />)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  centre: { alignItems: 'center', gap: 8 },
  mid: { textAlign: 'center' },
  qr: { backgroundColor: '#FFFFFF', padding: CELL * 4, borderRadius: 16 },
  line: { flexDirection: 'row', height: CELL },
  code: { fontSize: 32, lineHeight: 44, fontFamily: font.bold, letterSpacing: 6 },
});
