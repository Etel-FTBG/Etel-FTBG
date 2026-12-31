import React, { MutableRefObject, useEffect, useState } from 'react';
import { KeyboardAvoidingView, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { boot } from '../api/client';
import { getStatement } from '../api/statement';
import { useTheme } from '../theme/ThemeContext';
import { Gold, Money } from './Bits';
import CashOut from './CashOut';
import ChapaPay from './ChapaPay';
import Fuel from './Fuel';
import { DebtCard } from './HomeSheet';
import { birr, Debt, debtView, MoneyPageKey } from './homeLogic';
import { dayOf, openWays, payAmount, PayoutOptions, todayYmd, TopUpWay, topWay, TopWay } from './moneyLogic';
import { Bars, Card, Choice, Head, Note, Row, Section, styles as parts, Wait } from './MoneyParts';
import StatementPage from './StatementPage';
import Tips from './Tips';
import TopUp, { Paying } from './TopUp';
import { useLoad } from './useMoney';

const TITLE: Record<MoneyPageKey, string> = { week: 'Money', topup: 'Top up', cashout: 'Cash out', statement: 'Weekly statement', tips: 'Tips', fuel: 'Fuel log' };

interface Props {
  user: number;
  debt: Debt | null;
  start: MoneyPageKey;
  top: number;
  hidden: boolean; // a new ride or a trip is on the screen: this page waits below it with everything that was typed
  onBusy: (busy: boolean) => void; // money is being sent or a payment page is open
  onChanged: () => void; // what the driver owes may have changed
  back: MutableRefObject<() => boolean>;
}

// The Money tab (approved picture 9, and 12 when the cash limit is reached). Top-up, cash-out, statement, tips and fuel open here too.
export default function MoneyPage({ user, debt, start, top, hidden, onBusy, onChanged, back }: Props) {
  const { p } = useTheme();
  const [page, setPage] = useState<MoneyPageKey>(start);
  const [way, setWay] = useState<TopWay | ''>('');
  const [chapa, setChapa] = useState<{ pay: Paying; after?: () => void } | null>(null);
  const [sending, setSending] = useState(false);
  const week = useLoad(user, 'week', () => getStatement());
  const options = useLoad(user, 'payout', () => boot<PayoutOptions>('driver_payout_options', {}));
  const ways = useLoad(user, 'ways', () => boot<{ ways: TopUpWay[] }>('driver_topup_ways', {}));

  const busy = sending || !!chapa;
  useEffect(() => { onBusy(busy); }, [busy]);
  useEffect(() => () => onBusy(false), []);
  const go = (to: MoneyPageKey, first: TopWay | '' = '') => { setWay(first); setPage(to); };
  const toWeek = () => {
    setPage('week');
    week.reload();
    options.reload();
    onChanged();
  };
  const closeChapa = () => {
    const after = chapa?.after;
    setChapa(null);
    after?.();
  };
  back.current = () => {
    if (chapa) closeChapa();
    else if (sending) return true;
    else if (page !== 'week') toWeek();
    else return false;
    return true;
  };
  const refresh = () => { week.reload(); options.reload(); ways.reload(); onChanged(); };
  const both = { user, debt, onBusy: setSending, onChanged };
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.bg, paddingTop: top }, hidden && { display: 'none' }]}>
      <View style={[parts.flex, chapa && { display: 'none' }]}>
        <KeyboardAvoidingView behavior="padding" style={parts.flex}>
          <View style={styles.pad}><Head title={TITLE[page]} onBack={page === 'week' ? undefined : () => { back.current(); }} side={page === 'week' ? 'This week' : undefined} /></View>
          <ScrollView key={page} style={parts.flex} contentContainerStyle={[styles.pad, styles.body]} keyboardShouldPersistTaps="handled" refreshControl={page === 'week' ? <RefreshControl refreshing={false} onRefresh={refresh} tintColor={p.gold} /> : undefined}>
            {page === 'week' ? <Week debt={debt} week={week} options={options} ways={openWays(ways.data?.ways)} waysKnown={!!ways.data} onGo={go} onRetry={refresh} />
              : page === 'topup' ? <TopUp {...both} ways={ways} first={way} onChapa={(pay, after) => setChapa(pay && { pay, after })} />
              : page === 'cashout' ? <CashOut options={options} onBusy={setSending} />
              : page === 'statement' ? <StatementPage now={week.data} />
              : page === 'tips' ? <Tips user={user} />
              : <Fuel user={user} onBusy={setSending} />}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
      {chapa ? <ChapaPay url={chapa.pay.url} onDone={closeChapa} /> : null}
    </View>
  );
}

interface WeekProps {
  debt: Debt | null;
  week: ReturnType<typeof useLoad<Awaited<ReturnType<typeof getStatement>>>>;
  options: ReturnType<typeof useLoad<PayoutOptions>>;
  ways: TopUpWay[];
  waysKnown: boolean;
  onGo: (page: MoneyPageKey, way?: TopWay | '') => void;
  onRetry: () => void;
}
function Week({ debt, week, options, ways, waysKnown, onGo, onRetry }: WeekProps) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const [pick, setPick] = useState<TopWay | ''>('');
  const st = week.data;
  const today = todayYmd(Date.now());
  const now = dayOf(st, today);
  const paused = debtView(debt)?.level === 'blocked';
  const chosen = ways.find((w) => w.key === pick) || ways[0];
  const ready = options.data ? Number(options.data.available) || 0 : null;
  const cash = options.data?.open ? 'Waiting for the office' : ready === null ? 'Telebirr or bank' : ready > 0 ? `${t('ETB {n} ready').replace('{n}', birr(Math.floor(ready)))} · ${t('Telebirr or bank')}` : 'Nothing to cash out yet';
  return (
    <View style={parts.page}>
      {paused ? (
        <View style={parts.page}>
          <View style={[styles.stop, { backgroundColor: p.danger + '1A' }]} accessibilityLiveRegion="polite">
            <Ionicons name="warning-outline" size={22} color={p.danger} />
            <View style={parts.flex}>
              <Text style={[parts.strong, { color: p.text }]}>Cash trips are paused</Text>
              <Text style={[parts.sub, { color: p.text }]}>{t('You owe Etel ETB {a}. The limit is ETB {b}. Trips paid in the app still come.').replace('{a}', birr(debt?.owed)).replace('{b}', birr(debt?.limit))}</Text>
            </View>
          </View>
          <DebtCard debt={debt} />
          {ways.length ? (
            <View style={parts.page}>
              <Section>Pay with</Section>
              <View style={parts.choices}>{ways.map((w) => <Choice key={w.key} label={topWay(w.key).short} on={w.key === chosen?.key} onPress={() => setPick(w.key)} />)}</View>
              <Gold label={t('Pay ETB {n} now').replace('{n}', payAmount(debt).toLocaleString('en-US'))} onPress={() => onGo('topup', chosen?.key || '')} />
            </View>
          ) : waysKnown ? <Note>No top-up ways are open now. Ask the Etel office.</Note> : null}
        </View>
      ) : null}
      {st ? (
        <Card>
          <Text style={[parts.sub, { color: p.textSecondary }]}>You keep this week</Text>
          <Money n={st.total_with_tips} big />
          <Text style={[parts.sub, { color: p.textSecondary }]}>{st.totals.trips || st.tips ? `${st.totals.trips} ${t('trips')} · ${Math.round(Number(st.online_hours) || 0)} ${t('h online')} · ${t('tips')} ETB ${birr(st.tips)}` : t('No trips this week yet')}</Text>
          <Bars days={st} today={today} />
          {now ? <Text style={[parts.sub, { color: p.text }]}>{`${t('Today')}: ETB ${birr(now.you_keep)} · ${now.trips} ${t('trips')}`}</Text> : null}
        </Card>
      ) : null}
      {!st || week.fail ? <Wait fail={week.fail} onRetry={onRetry} /> : null}
      {paused ? null : <DebtCard debt={debt} onPay={() => onGo('topup')} />}
      <View>
        <Row first icon="download-outline" title="Cash out" sub={cash} onPress={() => onGo('cashout')} />
        <Row icon="add-circle-outline" title="Top up" sub="Top up or pay what you owe" onPress={() => onGo('topup')} />
        <Row icon="document-text-outline" title="Weekly statement" sub="Every trip, tips and hours" onPress={() => onGo('statement')} />
        <Row icon="heart-outline" title="Tips" sub="You keep every tip in full" onPress={() => onGo('tips')} />
        <Row icon="water-outline" title="Fuel log" sub="Track what you spend" onPress={() => onGo('fuel')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 18 },
  body: { paddingBottom: 24, paddingTop: 4 },
  stop: { borderRadius: 14, padding: 14, flexDirection: 'row', gap: 10 },
});
