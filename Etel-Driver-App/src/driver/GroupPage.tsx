import React, { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { Act, Gold, Link, Money, Quiet, Say } from './Bits';
import { Card, Field, Line, Note, Section, styles as parts, Wait } from './MoneyParts';
import { cancelGroupOnce, lockOnce, myGroup, removeOnce, tellGroupOnce } from './offerActions';
import { Group, groupMay, GroupRider, groupState, groupText, liveGroup } from './offersLogic';
import Page, { Info, OverProps } from './Page';
import { useLoad, useSend } from './useMoney';
import { useEvery } from './useOffers';
import { birr } from './homeLogic';

export interface GroupPageProps extends OverProps {
  user: number;
  shown: boolean; // this screen is in front
  onBusy: (busy: boolean) => void;
  onNavigate: (lat: number, lng: number, name: string) => void;
  onPost: () => void; // the web Driver posts a new one: it knows the road, so the price is right
}

// The group trip of this driver: the riders, what each one pays, the seats. Also opened in a trip (then with SOS).
export default function GroupPage({ user, shown, top, hidden, onBusy, onNavigate, onPost, onBack, onSos }: GroupPageProps & { onBack?: () => void; onSos?: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const r = useLoad(user, 'group', myGroup);
  const send = useSend(onBusy);
  const [text, setText] = useState('');
  useEvery(r.reload, 15000, shown && !send.busy);
  useEffect(() => () => onBusy(false), []); // closed while a message was on its way
  const g = liveGroup(r.data);
  const page = (body: React.ReactNode) => <Page top={top} hidden={hidden} title="Group trip" onBack={onBack} onSos={onSos} onRefresh={r.reload}>{body}</Page>;
  const said = send.say ? <Say text={send.say.text} bad={send.say.bad} /> : null;
  if (!g && !r.fresh) return page(<Wait fail={r.fail} onRetry={r.reload} />);
  if (!g) {
    return page(
      <View style={parts.page}>
        {said}
        <Card>
          <Text style={[parts.sub, { color: p.text }]}>Going somewhere? Post it. Riders near you can join and share the fare, so the car is full.</Text>
        </Card>
        {onSos ? null : <Gold icon="people-outline" label="Post a group trip" onPress={onPost} />}
        <Info>You earn the whole fare. Each rider pays you an equal share in cash.</Info>
      </View>,
    );
  }
  const may = groupMay(g);
  const put = async (write: Promise<Group>, done: string) => { r.put(await write); return { text: done }; };
  const lock = () => send.run(() => put(lockOnce(g, !g.locked), g.locked ? 'The seats are open again.' : 'Seats closed: no more riders can join'));
  const remove = (x: GroupRider) => send.ask('Remove this rider?', 'The fare is shared again among the others.', 'Remove', () => put(removeOnce(g, Number(x.user_id)), 'The rider is removed.'));
  const cancel = () => send.ask('Cancel this trip?', 'All riders of this group trip get a message.', 'Cancel this trip', async () => {
    await cancelGroupOnce(g);
    r.put(null);
    return { text: 'Your group trip is cancelled.' };
  });
  const tell = () => send.run(async () => {
    if (!groupText(text)) return { text: 'Write a short message first.', bad: true };
    await tellGroupOnce(g, text);
    setText('');
    return { text: 'Message sent to the riders.' };
  });
  const riders = g.people || [];
  return page(
    <View style={parts.page}>
      {r.fail ? <Wait fail onRetry={r.reload} /> : null}
      <Card>
        <Text style={[parts.strong, { color: p.blueText }]}>{groupState(g.state)}</Text>
        <Text style={[parts.strong, { color: p.text }]}>{[g.pickup_address, g.dropoff_address].filter(Boolean).join(' → ')}</Text>
        <Money n={g.total_fare} big />
        <Line label="Seats taken" value={`${g.riders} / ${g.seats_total}`} />
        <Line label="Each rider pays when the car is full" value={'ETB ' + birr(g.share_when_full)} />
        {Number(g.wallet_paid) > 0 ? <Line label="Paid with wallet" value={'ETB ' + birr(g.wallet_paid)} /> : null}
        {riders.length ? <Line strong label="Cash to collect" value={'ETB ' + birr(g.cash_to_collect)} /> : null}
      </Card>
      {said}
      <Section>Riders</Section>
      {riders.length ? null : <Note>No riders yet. They will see your trip and join.</Note>}
      {riders.map((x, i) => <Rider key={x.user_id || i} x={x} onNavigate={onNavigate} onRemove={may.edit && x.user_id ? () => remove(x) : undefined} />)}
      {may.message ? (
        <Card>
          <Field label="Short message to all riders" value={text} onChangeText={setText} maxLength={140} />
          <Quiet icon="chatbox-outline" label="Message the riders" onPress={tell} busy={send.busy} />
        </Card>
      ) : null}
      {may.edit ? <Quiet icon={g.locked ? 'lock-open-outline' : 'lock-closed-outline'} label={g.locked ? 'Open the seats' : 'Close the seats'} onPress={lock} busy={send.busy} /> : null}
      {may.edit ? <View style={styles.centre}><Link label="Cancel this trip" onPress={cancel} /></View> : null}
      <Info>You earn the whole fare. Each rider pays you an equal share in cash.</Info>
    </View>,
  );
}

function Rider({ x, onNavigate, onRemove }: { x: GroupRider; onNavigate: GroupPageProps['onNavigate']; onRemove?: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const pick = Number(x.pickup_lat) && Number(x.pickup_lng);
  const drop = Number(x.dropoff_lat) && Number(x.dropoff_lng);
  return (
    <Card>
      <View style={parts.line}>
        <Text style={[parts.strong, parts.shrink, { color: p.text }]}>{x.name || t('Rider')}</Text>
        <Text style={[parts.strong, { color: x.paid ? p.ok : p.text }]}>{x.paid ? t('Paid with wallet') : `${t('Cash')} ETB ${birr(x.share)}`}</Text>
      </View>
      <Line label="Pickup" value={x.pickup_address || '-'} />
      <Line label="Drop-off" value={x.dropoff_address || '-'} />
      <View style={styles.acts}>
        <Act icon="call-outline" label="Call" off={!x.phone} onPress={() => { Linking.openURL('tel:' + x.phone).catch(() => {}); }} />
        <Act icon="navigate-outline" label="To pickup" off={!pick} onPress={() => onNavigate(Number(x.pickup_lat), Number(x.pickup_lng), x.pickup_address || '')} />
        <Act icon="flag-outline" label="To drop-off" off={!drop} onPress={() => onNavigate(Number(x.dropoff_lat), Number(x.dropoff_lng), x.dropoff_address || '')} />
      </View>
      {onRemove ? <Link label="Remove from this trip" onPress={onRemove} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  acts: { flexDirection: 'row', gap: 8 },
  centre: { alignItems: 'center' },
});
