import React, { MutableRefObject, useState } from 'react';
import { Image, Pressable, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, translate, useLanguage } from '../i18n';
import { useCalendar } from '../calendar/calendarSetting';
import { fmtDate } from '../calendar/dateFormat';
import ProfileCard from '../components/ProfileCard';
import type { HubSession } from '../hub/session';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { Gold, Quiet, Say } from './Bits';
import DocPage from './DocPage';
import { birr, Debt } from './homeLogic';
import { Card, Line, Note, Row, Section, styles as parts, Wait } from './MoneyParts';
import Page, { OverProps } from './Page';
import PhotosPage from './PhotosPage';
import { askJobOnce, readInvite, readJob, readTypes } from './profileActions';
import { DocKey, DOCS, Docs, docState, Fix, fixView, initials, INVITE_LINK, jobView, numbers, today, vehicleForm, vehicleName } from './profileLogic';
import { DocRow, Fact, VehiclePic } from './ProfileParts';
import type { HomeData } from './useDriverHome';
import { Loaded, useLoad, useSend } from './useMoney';
import VehiclePage from './VehiclePage';

type Where = 'list' | 'vehicle' | 'photos' | 'job' | 'invite' | 'money' | 'settings' | DocKey;
interface Props extends OverProps {
  session: HubSession;
  driver: HomeData['driver'];
  debt: Debt | null;
  docs: Loaded<Docs>;
  fix: Loaded<Fix | null>;
  mapName: string; // '' = the app asks each time
  onMap: () => void;
  onOpen: (page: 'Help' | 'Support' | 'PhoneReady' | 'courier' | 'web' | 'topup') => void;
  onBusy: (busy: boolean) => void;
  onChanged: () => void;
  back: MutableRefObject<() => boolean>;
}
const START = { ok: 'Ends', soon: 'Ends', expired: 'Ended', review: 'Waiting for the office', missing: 'Not added' };

// The Profile tab (approved picture 11): who the driver is, the vehicle, the documents, the extra job, invite, help and settings.
export default function ProfilePage(props: Props) {
  const { top, hidden, session, driver, debt, docs, fix, mapName, onMap, onOpen, onBusy, onChanged, back } = props;
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const cal = useCalendar();
  const user = session.id;
  const [at, setAt] = useState<Where>('list');
  const [say, setSay] = useState('');
  const job = useLoad(user, 'job', readJob);
  const types = useLoad(user, 'types', readTypes);
  const go = (to: Where) => { setSay(''); setAt(to); };
  const up = () => setAt(at === 'photos' ? 'vehicle' : 'list');
  back.current = () => {
    if (at === 'list') return false;
    up();
    return true;
  };
  const over = { top, hidden };
  const doc = DOCS.find((d) => d.key === at);
  if (doc) return <DocPage key={at} {...over} doc={doc.key} onBack={up} onBusy={onBusy} onSent={() => { docs.reload(); setAt('list'); setSay('Sent. The office checks it.'); }} />;
  if (at === 'vehicle') return <VehiclePage {...over} user={user} driver={driver} onBack={up} onBusy={onBusy} onChanged={onChanged} onPhotos={() => go('photos')} />;
  if (at === 'photos') return <PhotosPage {...over} onBack={up} onBusy={onBusy} onSent={() => { fix.reload(); setAt('list'); setSay('Sent. The office checks it.'); }} />;
  if (at === 'invite') return <Page {...over} title="Invite a driver" onBack={up}><Invite user={user} /></Page>;
  if (at === 'job') return <Page {...over} title="Extra job: deliveries" onBack={up} onRefresh={job.reload}><ExtraJob job={job} role={session.role} onBusy={onBusy} onCourier={() => onOpen('courier')} /></Page>;
  if (at === 'money') return <Page {...over} title="How ETEL Money works" onBack={up}><HowMoney debt={debt} onTopUp={() => onOpen('topup')} /></Page>;
  if (at === 'settings') return (
    <Page {...over} title="Settings" onBack={up}>
      <View>
        <Row first icon="map-outline" title="Map app" sub={mapName || 'Ask me each time'} onPress={onMap} />
        <Row icon="phone-portrait-outline" title="Get this phone ready" sub="Location, alerts, battery, golden light" onPress={() => onOpen('PhoneReady')} />
        <Row icon="globe-outline" title="More settings" sub="Two-step sign-in, agreements, receipt printer. Opens the web Driver." onPress={() => onOpen('web')} />
      </View>
      <ProfileCard session={session} plain />
    </Page>
  );

  const now = today();
  const ready = Number(driver?.onboarded) === 1;
  const car = vehicleForm(driver);
  const seats = Number(types.data?.seats?.[car.type]) || 0;
  const ask = fixView(fix.data);
  const extra = jobView(job.data, session.role);
  const [rating, trips, priority] = numbers(driver);
  const photo = typeof driver?.selfie_url === 'string' && /^https:\/\//.test(driver.selfie_url) ? driver.selfie_url : '';
  const reload = () => { onChanged(); docs.reload(); fix.reload(); job.reload(); };
  const cells = [['Rating', rating], ['Trips', trips], ['Priority', priority]];
  return (
    <Page {...over} title="Profile" onRefresh={reload} name="list">
      <View style={styles.who}>
        <View style={[styles.face, { backgroundColor: p.blueBg }]}>
          {photo ? <Image source={{ uri: photo }} style={styles.face} accessible={false} /> : <Text style={[styles.letters, { color: p.blueText }]}>{initials(driver?.name || session.name)}</Text>}
        </View>
        <View style={parts.flex}>
          <Text style={[styles.name, { color: p.text }]} numberOfLines={2}>{String(driver?.name || session.name)}</Text>
          <Text style={[parts.sub, { color: p.textSecondary }]}>{[driver?.phone || session.phone, ready ? t('Verified') : ''].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      {say ? <Say text={say} /> : null}
      {ask ? (
        <Card>
          <Section>{ask.go ? 'The office asks you to fix something' : 'Waiting for the office'}</Section>
          {ask.go ? <Text style={[parts.sub, { color: p.text }]}>{ask.words.map(t).join(', ')}</Text> : <Note>You sent your new details. The office checks them.</Note>}
          {ask.go && ask.note ? <Text style={[parts.sub, { color: p.textSecondary }]}>{ask.note}</Text> : null}
          {ask.go ? <Gold label="Fix now" onPress={() => (ask.go === 'photos' ? go('photos') : onOpen('web'))} /> : null}
        </Card>
      ) : null}
      {driver && !ready ? <View><Row first icon="document-text-outline" title="Finish registration" sub="Opens the form in the web Driver" onPress={() => onOpen('web')} /></View> : null}
      <View style={[styles.cells, { borderColor: p.border }]}>
        {cells.map(([label, value], i) => (
          <View key={label} style={[styles.cell, i > 0 && { borderLeftWidth: 1, borderLeftColor: p.border }]}>
            <Text style={[parts.sub, { color: p.textSecondary }]} numberOfLines={1}>{label}</Text>
            <Text style={[styles.n, { color: p.text }]} numberOfLines={1}>{value}</Text>
          </View>
        ))}
      </View>
      <Pressable onPress={() => { tap(); if (ready) go('vehicle'); else onOpen('web'); }} accessibilityRole="button" style={[parts.row, { borderColor: p.border, backgroundColor: p.surface }]}>
        <VehiclePic type={car.type} />
        <View style={parts.flex}>
          <Text style={[parts.strong, { color: p.text }]}>{[t(vehicleName(car.type)), car.plate].filter(Boolean).join(' · ') || t('Vehicle')}</Text>
          <Text style={[parts.small, { color: p.textSecondary }]}>{[car.color, seats ? `${seats} ${t('seats')}` : ''].filter(Boolean).join(' · ') || t('Change the vehicle or send photos')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={p.textMuted} />
      </Pressable>
      <Section>Documents</Section>
      {!docs.data ? <Wait fail={docs.fail} onRetry={docs.reload} /> : (
        <View>
          {DOCS.map((d, i) => {
            const s = docState(docs.data?.[d.key], now);
            const sub = [t(START[s.state]), s.date ? (s.state === 'review' ? `· ${t('Ends')} ` : '') + fmtDate(s.date, cal, lang === 'am') : '', s.state === 'soon' || s.state === 'expired' ? '· ' + t('renew now') : ''].filter(Boolean).join(' ');
            return <DocRow key={d.key} first={i === 0} icon={d.icon} name={d.name} sub={sub} state={s.state} onPress={s.state === 'review' ? undefined : () => go(d.key)} />;
          })}
        </View>
      )}
      <Section>More</Section>
      <View>
        {extra ? <Row first icon="cube-outline" title="Extra job: deliveries" sub={extra.short} onPress={() => go('job')} /> : null}
        <Row first={!extra} icon="person-add-outline" title="Invite a driver" sub="Share your code with a friend" onPress={() => go('invite')} />
        <Row icon="wallet-outline" title="How ETEL Money works" sub="Cash trips, the limit and top up" onPress={() => go('money')} />
        <Row icon="help-circle-outline" title="Help" sub="Questions, phone number, support" onPress={() => onOpen('Help')} />
        <Row icon="settings-outline" title="Settings" sub="Language, colours, map app, sign out" onPress={() => go('settings')} />
      </View>
    </Page>
  );
}

function ExtraJob({ job, role, onBusy, onCourier }: { job: ReturnType<typeof useLoad<Awaited<ReturnType<typeof readJob>>>>; role: HubSession['role']; onBusy: (busy: boolean) => void; onCourier: () => void }) {
  const { p } = useTheme();
  const { busy, say, ask } = useSend(onBusy);
  const v = jobView(job.data, role);
  if (!v) return <Wait fail={job.fail} onRetry={job.reload} />;
  const send = () => ask('Ask for the courier job?', 'The office checks it. Your rides go on as before.', 'Ask', async () => {
    job.put({ ...job.data, ...(await askJobOnce()) });
    return { text: 'Sent. The office checks it.' };
  });
  return (
    <View style={parts.page}>
      <Section>{v.short}</Section>
      <Text style={[parts.sub, { color: p.text }]}>{v.text}</Text>
      {v.note ? <Card><Text style={[parts.sub, { color: p.text }]}>{v.note}</Text></Card> : null}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      {v.ask ? <Gold label={busy ? 'Sending' : 'Ask for the courier job'} onPress={send} busy={busy} /> : null}
      {v.open ? <Gold label="Open Courier" onPress={onCourier} /> : null}
    </View>
  );
}

function Invite({ user }: { user: number }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const info = useLoad(user, 'invite', readInvite);
  if (!info.data) return <Wait fail={info.fail} onRetry={info.reload} />;
  const code = String(info.data.referral_code || '');
  if (!code) return <Card><Text style={[parts.sub, { color: p.text }]}>You have no invite code yet. Ask ETEL support for one.</Text><Quiet icon="refresh" label="Try again" onPress={info.reload} /></Card>;
  return (
    <View style={parts.page}>
      <Note>More drivers means more rides for Hawassa.</Note>
      <Card>
        <Text style={[parts.sub, { color: p.textSecondary }]}>Your code</Text>
        <Text style={[styles.code, { color: p.text }]} selectable>{code}</Text>
        <Line label="Drivers who joined" value={String(Number(info.data.referred_count) || 0)} strong />
      </Card>
      <Gold icon="share-social-outline" label="Share my code" onPress={() => { Share.share({ message: `${t('Drive with ETEL Ride in Hawassa. When you sign up, use my code:')} ${code}\n${INVITE_LINK}` }).catch(() => {}); }} />
      <Note>Press and hold the code to copy it.</Note>
    </View>
  );
}

function HowMoney({ debt, onTopUp }: { debt: Debt | null; onTopUp: () => void }) {
  const limit = Number(debt?.limit) || 0;
  const title = !debt ? 'The limit' : limit > 0 ? translate('The limit is ETB {n}').replace('{n}', birr(limit)) : 'No limit is set now';
  return (
    <View style={parts.page}>
      <Fact icon="wallet-outline" title="What it is" sub="Money you keep with Etel for your trips." />
      <Fact icon="cash-outline" title="Cash trips" sub="You take the cash. What you owe Etel shows in Money." />
      <Fact icon="alert-circle-outline" title={title} sub={debt && limit <= 0 ? 'Trips are not paused for what you owe.' : 'Over the limit, cash trips pause until you pay.'} />
      <Fact icon="phone-portrait-outline" title="Trips paid in the app" sub="These still come, also over the limit." />
      <Fact icon="time-outline" title="Top up" sub="Etel checks each payment before it shows." />
      <Gold label="Top up now" onPress={onTopUp} />
    </View>
  );
}

const styles = StyleSheet.create({
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  face: { width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  letters: { fontSize: 20, lineHeight: 30, fontFamily: font.bold },
  name: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  cells: { flexDirection: 'row', borderWidth: 1, borderRadius: 14 },
  cell: { flex: 1, paddingHorizontal: 12, paddingVertical: 8 },
  n: { fontSize: 18, lineHeight: 27, fontFamily: font.bold },
  code: { fontSize: 32, lineHeight: 44, fontFamily: font.bold, letterSpacing: 4 },
});
