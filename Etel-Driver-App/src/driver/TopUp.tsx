import React, { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Text, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { tripTime } from '../statement/statementLogic';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { uploadImage } from '../api/upload';
import { Gold, Icon, Quiet, Say } from './Bits';
import { birr } from './homeLogic';
import { chapaPaid, chapaStart, topUpOnce, topUps } from './moneyActions';
import { amountOf, chapaPage, openWays, payAmount, STATUS, TOP_WAYS, TopUp as Asked, topUpProblem, TopUpWay, topWay, TopWay } from './moneyLogic';
import { Card, Field, Line, Note, PageProps, Row, Section, styles as parts, Wait } from './MoneyParts';
import { Loaded, useLoad, useSend } from './useMoney';

export interface Paying { url: string; ref: string }
const NAMES: Record<string, string> = { etelpay: 'Etel Pay', manual_receipt: 'Bank transfer', cash_agent: 'Cash', chapa: 'Chapa' };

// "Top up": pay what you owe Etel, or add money. Only the ways that the owner opened. The office adds the money, or Chapa at once.
export default function TopUp({ user, debt, ways, first, onChapa, onBusy, onChanged }: PageProps & { ways: Loaded<{ ways: TopUpWay[] }>; first: TopWay | ''; onChapa: (p: Paying | null, after?: () => void) => void }) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const list = useLoad<{ topups: Asked[] }>(user, 'topups', topUps);
  const { busy, say, setSay, ask, run } = useSend(onBusy);
  const [pick, setPick] = useState<TopWay | ''>(first);
  const [amount, setAmount] = useState(() => { const n = payAmount(debt); return n ? String(n) : ''; });
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');
  const open = openWays(ways.data?.ways);
  if (!ways.data) return <Wait fail={ways.fail} onRetry={ways.reload} />;
  const way = open.find((w) => w.key === pick) || (open.length === 1 ? open[0] : null);

  const addPhoto = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!r.canceled && r.assets?.[0]) setPhoto(r.assets[0].uri);
    } catch {
      setSay({ text: 'Could not open your photos. Try again.', bad: true });
    }
  };
  const pay = () => { setSay(null); run(async () => {
    const page = await chapaStart(amountOf(amount));
    if (!chapaPage(page.checkout_url)) throw new Error('Could not open the payment page. Choose another way.');
    onChapa({ url: page.checkout_url, ref: page.tx_ref }, () => run(async () => {
      const paid = await chapaPaid(page.tx_ref);
      if (paid) setAmount('');
      await list.reload();
      onChanged();
      return paid ? { text: 'Payment received. Your balance is updated.' } : { text: 'We could not confirm a payment. If you paid, look again in a minute.', bad: true };
    }));
    return null;
  }); };
  const send = () => {
    if (!way) return;
    const wrong = topUpProblem({ way: way.key, amount, reference, photo });
    if (wrong) return setSay({ text: wrong, bad: true });
    if (way.key === 'chapa') return pay();
    const key = way.key;
    const n = amountOf(amount);
    ask('Send this request?', `ETB ${n.toLocaleString('en-US')} · ${t(topWay(key).name)}${key === 'etelpay' ? '\n' + reference.trim() : ''}`, 'Send request', async () => {
      const last = list.fresh ? Math.max(0, ...(list.data?.topups || []).map((x) => Number(x.id) || 0)) : null;
      try {
        const url = photo && key !== 'cash' ? await uploadImage(photo, 'topup_receipt') : '';
        await topUpOnce({ way: key, amount: n, reference, note, photo: url }, last);
        setAmount('');
        setReference('');
        setNote('');
        setPhoto('');
        return { text: 'Your request is saved. The office checks it and adds it to your balance.' };
      } finally {
        await list.reload();
        onChanged();
      }
    });
  };
  const topups = (list.data?.topups || []).slice(0, 5);
  return (
    <View style={parts.page}>
      {payAmount(debt) ? <Card><Line label="You owe Etel" value={'ETB ' + birr(debt?.owed)} strong /></Card> : null}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      {open.length === 0 ? <Note>No top-up ways are open now. Ask the Etel office.</Note> : <Section>Choose how to pay</Section>}
      {TOP_WAYS.filter((w) => open.some((x) => x.key === w.key)).map((w) => <Row key={w.key} icon={w.icon as Icon} title={w.name} sub={w.sub} chosen={w.key === way?.key} onPress={() => { setPick(w.key); setSay(null); }} />)}
      {way ? (
        <View style={parts.page}>
          <Where way={way} />
          <Field label="Amount (ETB)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!busy} placeholder="0" />
          {way.key === 'etelpay' ? <Field label="Etel Pay reference" value={reference} onChangeText={setReference} autoCapitalize="characters" autoCorrect={false} maxLength={40} editable={!busy} /> : null}
          {way.key === 'bank' || way.key === 'cash' ? <Field label="Note (optional)" value={note} onChangeText={setNote} maxLength={255} editable={!busy} /> : null}
          {way.key === 'bank' || way.key === 'etelpay' ? (
            <View style={parts.page}>
              {photo ? <Image source={{ uri: photo }} style={[styles.photo, { backgroundColor: p.surfaceAlt }]} resizeMode="contain" accessibilityLabel={t('Receipt photo')} /> : null}
              <Quiet icon="image-outline" label={photo ? 'Photo added. Tap to change.' : way.key === 'bank' ? 'Add the receipt photo' : 'Add a receipt photo (optional)'} onPress={addPhoto} busy={busy} />
            </View>
          ) : null}
          <Gold label={busy ? 'Please wait' : way.key === 'chapa' ? 'Pay with Chapa' : 'Send request'} onPress={send} busy={busy} />
        </View>
      ) : null}
      {topups.length ? (
        <Card>
          <Section>Your top-ups</Section>
          {topups.map((x) => (
            <View key={x.id}>
              <Line label={'ETB ' + birr(x.amount) + ' · ' + t(NAMES[x.source] || 'Top up')} value={t(STATUS[x.status] || x.status)} />
              <Note>{tripTime(x.created_at, cal, lang === 'am')}</Note>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}

// Where the money goes. The numbers can be copied: press and hold.
function Where({ way }: { way: TopUpWay }) {
  const { p } = useTheme();
  const number = (n: string) => <Text selectable style={[styles.number, { color: p.text }]}>{n}</Text>;
  const banks = way.key === 'bank' ? way.banks || [] : [];
  if (!way.details && !way.phone && !banks.length) return null;
  return (
    <Card>
      {way.phone ? <View><Note>Send the money to this Etel Pay number</Note>{number(way.phone)}</View> : null}
      {banks.length ? <Note>Send to one of these accounts</Note> : null}
      {banks.map((b, i) => (
        <View key={i}>
          <Text style={[parts.strong, { color: p.text }]}>{b.display_name}</Text>
          {number(b.account_number)}
          <Text style={[parts.sub, { color: p.textSecondary }]}>{b.account_name}</Text>
        </View>
      ))}
      {way.phone || banks.length ? <Note>Press and hold the number to copy it.</Note> : null}
      {way.details ? <Text style={[parts.sub, { color: p.text }]}>{way.details}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  number: { fontSize: 20, lineHeight: 30, fontFamily: font.bold, letterSpacing: 0.5 },
  photo: { height: 160, borderRadius: 14 },
});
