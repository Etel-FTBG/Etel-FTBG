import React, { MutableRefObject, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { Gold, Icon, Link, Money, Say } from './Bits';
import GroupPage, { GroupPageProps } from './GroupPage';
import { Card, Line, Note, Section, styles as parts, Wait } from './MoneyParts';
import { myGroup } from './offerActions';
import { findOffer, km, leaves, liveGroup, Offer, offerIcon, offerLists, Pull, waited } from './offersLogic';
import Page, { Info } from './Page';
import type { AcceptProblem } from './rideLogic';
import { Loaded, useLoad } from './useMoney';
import { useEvery } from './useOffers';

interface Props extends GroupPageProps {
  start: 'list' | 'group';
  pull: Loaded<Pull>;
  taking: boolean; // "Take this trip" is on its way
  onTake: (id: number, failed: (p: AcceptProblem) => void) => void;
  onPay: () => void;
  back: MutableRefObject<() => boolean>;
}
const TAKEN = 'That trip was already taken.';

// The Offers tab (approved picture 10): special trips, trips that wait far from the driver, and the group trip. The list comes from the server.
export default function OffersPage(props: Props) {
  const { start, pull, taking, onTake, onPay, back, top, hidden, user, shown } = props;
  const [page, setPage] = useState<'list' | 'group'>(start);
  const [open, setOpen] = useState<Offer | null>(null);
  const [say, setSay] = useState<{ text: string; pay?: boolean } | null>(null);
  const group = useLoad(user, 'group', myGroup);
  useEffect(() => { pull.reload(); }, []); // the list of the number on the tab can be 30 seconds old
  useEvery(group.reload, 15000, shown && page === 'list');

  // The list changed: the open trip is still there, or somebody else took it.
  const now = open ? findOffer(pull.data, open.id) : null;
  const gone = !!open && pull.fresh && !now && !taking;
  useEffect(() => { if (gone) { setOpen(null); setSay({ text: TAKEN }); } }, [gone]);

  const close = () => { setOpen(null); setSay(null); };
  back.current = () => {
    if (taking) return true;
    if (open) close();
    else if (page === 'group' && start === 'list') { setPage('list'); group.reload(); } else return false;
    return true;
  };
  if (page === 'group') return <GroupPage {...props} onBack={start === 'list' ? () => { back.current(); } : undefined} />;
  const show = now || open;
  if (show) {
    const take = () => {
      setSay(null);
      onTake(Number(show.id), (p) => { if (p.gone) { setOpen(null); pull.reload(); setSay({ text: TAKEN }); } else setSay(p); });
    };
    return (
      <Page top={top} hidden={hidden} title="Trip" onBack={() => { back.current(); }} name={'o' + show.id}>
        <Detail o={show} />
        {say ? <Say text={say.text} bad /> : null}
        {say?.pay ? <Link label="Pay now" onPress={onPay} /> : null}
        <Gold label={taking ? 'Accepting' : 'Take this trip'} onPress={take} busy={taking} />
      </Page>
    );
  }
  const { special, far } = offerLists(pull.data);
  const pick = (o: Offer) => { setSay(null); setOpen(o); };
  const refresh = () => { pull.reload(); group.reload(); };
  return (
    <Page top={top} hidden={hidden} title="Offers" sub="Trips that pay more, near you now." onRefresh={refresh} name="list">
      {say ? <Say text={say.text} bad /> : null}
      {pull.fail ? <Wait fail onRetry={refresh} />
        : !pull.data ? <Wait fail={false} onRetry={refresh} />
        : pull.data.no_position ? <Card><Note>Turn on your location and go online to see trips near you.</Note></Card>
        : special.length + far.length === 0 ? (
          <Card>
            <Section>Nothing right now</Section>
            <Note>This list fills when a special trip comes in or a trip waits for a driver.</Note>
          </Card>
        ) : (
          <View style={parts.page}>
            {special.length ? <Section>Special trips</Section> : null}
            {special.map((o) => <Trip key={o.id} o={o} onPress={() => pick(o)} />)}
            {far.length ? <Section>Waiting far from you</Section> : null}
            {far.map((o) => <Trip key={o.id} o={o} onPress={() => pick(o)} />)}
          </View>
        )}
      <Section>Group trips</Section>
      <GroupRow g={liveGroup(group.data)} onPress={() => { setSay(null); setPage('group'); }} />
      <Info>Offers come and go fast. Turn on notifications so you do not miss one.</Info>
    </Page>
  );
}

// "Sweet area: Piassa": the first words have an Amharic word, the name stays.
const tagWord = (label: string | undefined, t: (s: string) => string) => (label || '').split(': ').map((x, i) => (i ? x : t(x))).join(': ');
const way = (a: string | undefined, b: string | undefined) => `${a || '-'} → ${b || '-'}`;
function Box({ icon, title, sub, onPress, children }: { icon: Icon; title: string; sub: string; onPress: () => void; children?: React.ReactNode }) {
  const { p } = useTheme();
  return (
    <Pressable onPress={() => { tap(); onPress(); }} accessibilityRole="button" style={[styles.box, { borderColor: p.border, backgroundColor: p.surface }]}>
      <Ionicons name={icon} size={24} color={p.blueText} />
      <View style={parts.flex}>
        <Text style={[parts.strong, { color: p.text }]}>{title}</Text>
        <Text style={[parts.small, { color: p.textSecondary }]}>{sub}</Text>
      </View>
      <View style={styles.end}>{children}</View>
    </Pressable>
  );
}
function Trip({ o, onPress }: { o: Offer; onPress: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const label = o.tags?.[0]?.label;
  return (
    <Box icon={offerIcon(o)} title={way(o.pickup_address, o.dropoff_address)} sub={[tagWord(label, t), `${km(o.trip_km)} ${t('km')}`].filter(Boolean).join(' · ')} onPress={onPress}>
      <Money n={o.fare} />
      <Text style={[parts.small, { color: p.ok }]}>{`${km(o.from_driver_km)} ${t('km away')}`}</Text>
    </Box>
  );
}
function GroupRow({ g, onPress }: { g: ReturnType<typeof liveGroup>; onPress: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  if (!g) return <Box icon="people-outline" title="Post a group trip" sub="Riders near you can join and share the fare." onPress={onPress}><Ionicons name="chevron-forward" size={20} color={p.textMuted} /></Box>;
  const at = leaves(g.depart_at);
  return (
    <Box icon="people-outline" title={g.dropoff_address ? (g.pickup_address ? way(g.pickup_address, g.dropoff_address) : g.dropoff_address) : t('Your group trip')} sub={t('{a} of {b} seats taken').replace('{a}', String(g.riders)).replace('{b}', String(g.seats_total))} onPress={onPress}>
      <Money n={g.total_fare} />
      {at && g.state === 'open' ? <Text style={[parts.small, { color: p.textSecondary }]}>{`${t('leaves')} ${at}`}</Text> : null}
    </Box>
  );
}
function Detail({ o }: { o: Offer }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const [n, unit] = waited(o.waiting_s);
  return (
    <Card>
      <Money n={o.fare} big />
      <Line label="Pickup" value={o.pickup_address || '-'} />
      <Line label="Drop-off" value={o.dropoff_address || '-'} />
      <Line label="Trip" value={`${km(o.trip_km)} ${t('km')}`} />
      <Line label="From you" value={`${km(o.from_driver_km)} ${t('km')}${o.eta_min ? ` · ~${o.eta_min} ${t('min')}` : ''}`} />
      <Line label="Waited" value={`${n} ${t(unit)}`} />
      {o.passenger_name ? <Line label="Passenger" value={o.passenger_name} /> : null}
      {(o.tags || []).map((x, i) => <Text key={i} style={[parts.sub, { color: p.text }]}>{[tagWord(x.label, t), x.note || ''].filter(Boolean).join(': ')}</Text>)}
    </Card>
  );
}

const styles = StyleSheet.create({
  box: { minHeight: 72, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  end: { alignItems: 'flex-end', gap: 2 },
});
