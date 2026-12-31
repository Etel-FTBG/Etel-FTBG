import React, { useState } from 'react';
import { View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { tripTime } from '../statement/statementLogic';
import { useTheme } from '../theme/ThemeContext';
import { Gold, Money, Quiet, Say } from './Bits';
import { birr } from './homeLogic';
import { cancelRequestOnce, cashOutOnce, requestOnce } from './moneyActions';
import { accountOf, amountOf, cashOutProblem, PayoutOptions, PayWay, payWays, STATUS, wayName } from './moneyLogic';
import { Card, Field, Line, Note, PageProps, Row, Section, styles, Wait } from './MoneyParts';
import { Loaded, useSend } from './useMoney';

const NO_ANSWER = 'No answer from the server. We do not know if it was sent. Look at your balance and your Etel Pay wallet before you try again.';
const HELD = 'The money left your balance and is on its way to your Etel Pay wallet. Look in your wallet in a few minutes. Do not send it again.';

// "Cash out": to the Etel Pay wallet at once, or to Telebirr and banks by the office. The server holds the amount and decides.
export default function CashOut({ options, onBusy }: { options: Loaded<PayoutOptions> } & Pick<PageProps, 'onBusy'>) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const o = options.data;
  const last = o?.last;
  const { busy, say, setSay, ask } = useSend(onBusy);
  const [way, setWay] = useState<PayWay | ''>('');
  const [amount, setAmount] = useState('');
  const [account, setAccount] = useState<string | null>(null); // null = not touched: the last one that was used
  const [name, setName] = useState<string | null>(null);
  if (!o) return <Wait fail={options.fail} onRetry={options.reload} />;

  const known = payWays(o.ways);
  const method: PayWay = way || (known.find((w) => w.key === last?.method) || known[0]).key;
  const numberNow = account ?? (last?.method === method ? last.account_number : '');
  const nameNow = name ?? last?.account_name ?? '';
  const send = () => {
    const wrong = cashOutProblem({ method, amount, account: numberNow, name: nameNow, min: Number(o.min) || 0, available: Number(o.available) || 0 });
    if (wrong) return setSay({ text: t(wrong).replace('{n}', birr(o.min)), bad: true });
    const n = amountOf(amount);
    const wallet = method === 'etelpay';
    const to = accountOf(method, numberNow);
    ask('Cash out?', `ETB ${n.toLocaleString('en-US')} · ${t(wayName(method))}${wallet ? '' : `\n${to}\n${nameNow.trim()}`}`, wallet ? 'Cash out now' : 'Request cash-out', async () => {
      try {
        if (!wallet) {
          await requestOnce({ method, amount: n, account: to, name: nameNow.trim() });
          setAmount('');
          return { text: 'Request sent. The amount is held for you.' };
        }
        const how = await cashOutOnce(n, Number(o.available));
        if (how !== 'unknown') setAmount('');
        return how === 'sent' ? { text: 'Sent to your Etel Pay wallet' } : how === 'held' ? { text: HELD } : { text: NO_ANSWER, bad: true };
      } finally {
        await options.reload();
      }
    });
  };
  const open = o.open;
  const cancel = () => open && ask('Cancel this cash-out?', `ETB ${birr(open.amount)} · ${t(wayName(open.method))}`, 'Cancel request', async () => {
    try {
      await cancelRequestOnce(Number(open.id));
      return { text: 'Cancelled. The money is back in your balance.' };
    } finally {
      await options.reload();
    }
  });
  const history = (o.history || []).filter((h) => h.status !== 'requested');
  return (
    <View style={styles.page}>
      <Card>
        <Text style={[styles.sub, { color: p.textSecondary }]}>You can cash out</Text>
        <Money n={Math.floor(Number(o.available) || 0)} big />
      </Card>
      {options.fail ? <Wait fail onRetry={options.reload} /> : null}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      {open ? (
        <Card>
          <Section>Waiting for the office</Section>
          <Line label="Amount (ETB)" value={'ETB ' + birr(open.amount)} strong />
          <Line label={wayName(open.method)} value={open.account_number} />
          <Line label="Name on the account" value={open.account_name} />
          <Note>The office pays by hand and you get a message when it is paid. The amount is held for you until then.</Note>
          <Quiet label={busy ? 'Please wait' : 'Cancel request'} onPress={cancel} busy={busy} />
        </Card>
      ) : Number(o.available) > 0 ? (
        <View style={styles.page}>
          <Section>Where should we send it?</Section>
          {known.map((w) => <Row key={w.key} icon={w.key === 'etelpay' ? 'wallet-outline' : w.key === 'telebirr' ? 'phone-portrait-outline' : 'business-outline'} title={w.name} sub={w.sub} chosen={w.key === method} onPress={() => { if (w.key !== method) { setWay(w.key); setAccount(null); setSay(null); } }} />)}
          <Field label="Amount (ETB)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!busy} placeholder="0" />
          {method === 'etelpay' ? null : (
            <View style={styles.page}>
              <Note>{t('Smallest: ETB {n}').replace('{n}', birr(o.min))}</Note>
              <Field label={method === 'telebirr' ? 'Telebirr phone number' : 'Bank account number'} value={numberNow} onChangeText={setAccount} keyboardType="number-pad" editable={!busy} />
              <Field label="Name on the account" value={nameNow} onChangeText={setName} editable={!busy} maxLength={80} />
              <Note>The office pays by hand and you get a message when it is paid. The amount is held for you until then.</Note>
            </View>
          )}
          <Gold label={busy ? 'Sending...' : method === 'etelpay' ? 'Cash out now' : 'Request cash-out'} onPress={send} busy={busy} off={!options.fresh} />
        </View>
      ) : <Note>Nothing to cash out yet</Note>}
      {history.length ? (
        <Card>
          <Section>Your cash-outs</Section>
          {history.map((h) => (
            <View key={h.id}>
              <Line label={'ETB ' + birr(h.amount) + ' · ' + t(wayName(h.method))} value={t(STATUS[h.status] || h.status)} />
              <Note>{[tripTime(h.created_at, cal, lang === 'am'), h.reference || '', h.note || ''].filter(Boolean).join(' · ')}</Note>
            </View>
          ))}
        </Card>
      ) : null}
    </View>
  );
}
