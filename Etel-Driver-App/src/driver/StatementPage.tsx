import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { useTheme } from '../theme/ThemeContext';
import { getStatement, Statement, StatementTrip } from '../api/statement';
import { money, tripTime, weekLabel } from '../statement/statementLogic';
import { Money, Quiet } from './Bits';
import { etelShare, todayYmd, weekText } from './moneyLogic';
import { Bars, Card, Line, Note, Section, styles as parts, Wait } from './MoneyParts';

const MOST = 40; // trips on the page, as in the web Driver

// "Weekly statement": one week, up to 12 weeks back. The share of Etel is an amount in birr.
export default function StatementPage({ now }: { now: Statement | null }) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const am = lang === 'am';
  const [st, setSt] = useState(now);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(false);
  const [open, setOpen] = useState(0);
  const want = useRef<string | undefined>(undefined);
  const alive = useRef(true);
  const load = async (week?: string) => {
    want.current = week;
    setBusy(true);
    setFail(false);
    const d = await getStatement(week).catch(() => null);
    if (!alive.current || want.current !== week) return;
    if (d) { setSt(d); setOpen(0); }
    setFail(!d);
    setBusy(false);
  };
  useEffect(() => {
    alive.current = true;
    load();
    return () => { alive.current = false; };
  }, []);
  if (!st) return <Wait fail={fail} onRetry={() => load(want.current)} />;
  const c = st.totals;
  const trips = st.trips.slice(0, MOST);
  const arrow = (icon: 'chevron-back' | 'chevron-forward', label: string, week: string | null) => (
    <Pressable disabled={!week || busy} onPress={() => week && load(week)} style={[styles.arrow, { borderColor: p.border, backgroundColor: p.surface }, !week && styles.dim]} accessibilityRole="button" accessibilityLabel={t(label)} accessibilityState={{ disabled: !week }}>
      <Ionicons name={icon} size={20} color={p.text} />
    </Pressable>
  );
  return (
    <View style={parts.page}>
      <View style={styles.nav}>
        {arrow('chevron-back', 'Previous week', st.prev_week)}
        {busy ? <ActivityIndicator color={p.gold} style={parts.flex} /> : <Text style={[parts.strong, styles.week, { color: p.text }]}>{weekLabel(st.week_start, st.week_end, cal, am)}</Text>}
        {arrow('chevron-forward', 'Next week', st.next_week)}
      </View>
      {fail ? <Wait fail onRetry={() => load(want.current)} /> : null}
      <Card>
        <Text style={[parts.sub, { color: p.textSecondary }]}>You keep</Text>
        <Money n={st.total_with_tips} big />
        <Text style={[parts.sub, { color: p.textSecondary }]}>{`${c.trips} ${t('trips')} · ${st.online_hours} ${t('h online')}${st.per_hour ? ` · ${money(st.per_hour)} ${t('for each hour')}` : ''}`}</Text>
        <Bars days={st} today={todayYmd(Date.now())} />
      </Card>
      <Card>
        <Line label="Paid by riders" value={money(c.rider_paid)} />
        {c.promo ? <Line label="Promo paid by Etel" value={money(c.promo)} /> : null}
        <Line label="Etel share" value={money(etelShare(c))} />
        <Line label="Kept from trips" value={money(c.you_keep)} />
        <Line label="Tips from riders" value={money(st.tips)} />
        <Line label="You keep" value={money(st.total_with_tips)} strong />
      </Card>
      <Card>
        <Line label="Collected in cash" value={money(c.cash_collected)} />
        <Line label="Collected by Etel" value={money(c.etel_collected)} />
      </Card>
      <Quiet icon="share-social-outline" label="Share statement" onPress={() => { Share.share({ message: weekText(st, cal, am, t) }).catch(() => {}); }} />
      <Card>
        <Section>Trips</Section>
        {trips.length === 0 ? <Note>No finished trips this week.</Note> : null}
        {trips.map((x) => <Trip key={x.id} x={x} when={tripTime(x.completed_at, cal, am)} open={open === x.id} onPress={() => setOpen(open === x.id ? 0 : x.id)} />)}
        {st.trips.length > MOST ? <Note>{t('The newest {n} trips are shown here.').replace('{n}', String(MOST))}</Note> : null}
      </Card>
    </View>
  );
}

function Trip({ x, when, open, onPress }: { x: StatementTrip; when: string; open: boolean; onPress: () => void }) {
  const { p } = useTheme();
  return (
    <View style={[styles.trip, { borderTopColor: p.border }]}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.tripRow}>
        <View style={parts.flex}>
          <Text style={[parts.sub, { color: p.text }]} numberOfLines={open ? undefined : 1}>{[x.pickup, x.dropoff].filter(Boolean).join(' - ') || '#' + x.id}</Text>
          <Text style={[parts.small, { color: p.textSecondary }]}>{when}</Text>
        </View>
        <Text style={[parts.strong, { color: p.text }]}>{money(x.you_keep)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={p.textMuted} />
      </Pressable>
      {open ? (
        <View style={styles.more}>
          <Line label="Rider paid" value={money(x.rider_paid)} />
          {x.promo ? <Line label="Promo paid by Etel" value={money(x.promo)} /> : null}
          <Line label="Etel share" value={money(etelShare(x))} />
          <Line label="You keep" value={money(x.you_keep)} strong />
          <Note>{x.collected_by === 'etel' ? 'Etel collected this fare for you.' : 'You collected this fare in cash.'}</Note>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  arrow: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dim: { opacity: 0.35 },
  week: { flex: 1, textAlign: 'center' },
  trip: { borderTopWidth: 1 },
  tripRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  more: { paddingBottom: 10, gap: 4 },
});
