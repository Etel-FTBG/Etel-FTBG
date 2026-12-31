import React, { MutableRefObject, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { getAnnouncements } from '../api/extras';
import { useCalendar } from '../calendar/calendarSetting';
import { fmtDateTime } from '../calendar/dateFormat';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { Icon } from './Bits';
import { isNew, markRead, NewsItem, NewsKind, newsOf, unread } from './chatLogic';
import { Card, Note, Row, styles as parts, Wait } from './MoneyParts';
import { readNews } from './offerActions';
import Page, { Info, OverProps } from './Page';
import { useLoad } from './useMoney';

const KINDS: { kind: NewsKind; icon: Icon; title: string; sub: string }[] = [
  { kind: 'news', icon: 'newspaper-outline', title: 'News for drivers', sub: 'Latest updates for drivers' },
  { kind: 'notification', icon: 'notifications-outline', title: 'Support notifications', sub: 'Alerts and reminders' },
  { kind: 'partner', icon: 'business-outline', title: 'From Etel Group', sub: 'Partner announcements' },
];
interface Props extends OverProps { user: number; onSupport: () => void; back: MutableRefObject<() => boolean> }

// The Chats tab: support and the news of Etel. The chat with a rider is in the trip (Message).
export default function ChatsPage({ user, top, hidden, onSupport, back }: Props) {
  const { t } = useLanguage();
  const [kind, setKind] = useState<NewsKind | null>(null);
  const news = useLoad<NewsItem[]>(user, 'news', () => getAnnouncements().then((r) => r.announcements || []));
  back.current = () => {
    if (!kind) return false;
    setKind(null);
    return true;
  };
  const now = KINDS.find((k) => k.kind === kind);
  if (now) return <Page top={top} hidden={hidden} title={now.title} onBack={() => setKind(null)} onRefresh={news.reload} name={now.kind}><News kind={now.kind} news={news} /></Page>;
  return (
    <Page top={top} hidden={hidden} title="Chats" onRefresh={news.reload} name="list">
      <View>
        <Row first icon="help-buoy-outline" title="Support" sub="Get help with your account" onPress={onSupport} />
        {KINDS.map((k) => {
          const n = unread(news.data, k.kind);
          return <Row key={k.kind} icon={k.icon} title={k.title} sub={n ? `${n} ${t('new')} · ${t(k.sub)}` : k.sub} onPress={() => setKind(k.kind)} />;
        })}
      </View>
      <Info>To write to a rider, take a ride and tap Message.</Info>
    </Page>
  );
}

function News({ kind, news }: { kind: NewsKind; news: ReturnType<typeof useLoad<NewsItem[]>> }) {
  const { p } = useTheme();
  const { lang } = useLanguage();
  const cal = useCalendar();
  const list = newsOf(news.data, kind);
  // Shown here = read, as on the web. The mark "new" stays until this page closes.
  const [fresh, setFresh] = useState<number[]>([]);
  const ids = list.filter(isNew).map((n) => Number(n.id)).join();
  useEffect(() => {
    if (!ids || !news.data) return;
    const these = ids.split(',').map(Number);
    setFresh((was) => [...was, ...these]);
    these.forEach(readNews);
    news.put(markRead(news.data, these));
  }, [ids]);
  if (!news.data) return <Wait fail={news.fail} onRetry={news.reload} />;
  return (
    <View style={parts.page}>
      {news.fail ? <Wait fail onRetry={news.reload} /> : null}
      {list.length === 0 ? <Card><Note>Nothing here yet.</Note></Card> : null}
      {list.map((n) => (
        <Card key={n.id}>
          <View style={parts.line}>
            <Text style={[parts.strong, parts.shrink, { color: p.text }]}>{n.title}</Text>
            {fresh.includes(Number(n.id)) ? <Text style={[styles.tag, { color: p.blueText, backgroundColor: p.blueBg }]}>New</Text> : null}
          </View>
          <Text style={[parts.sub, { color: p.text }]}>{n.body}</Text>
          <Text style={[parts.small, { color: p.textSecondary }]}>{fmtDateTime(n.created_at, cal, lang === 'am')}</Text>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { fontSize: 13, lineHeight: 20, fontFamily: font.bold, borderRadius: 6, paddingHorizontal: 6, overflow: 'hidden' },
});
