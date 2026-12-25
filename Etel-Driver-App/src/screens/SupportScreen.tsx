import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput, Alert, translate, useLanguage } from '../i18n';
import { ScreenHeader } from '../components/Rows';
import { useSupportStyles } from './supportStyles';
import { useCalendar } from '../calendar/calendarSetting';
import { fmtStamp } from '../calendar/dateFormat';
import { useSession } from '../hub/session';
import { SupMessage, SupMeta, SupTicket, supClose, supCreate, supGet, supMeta, supMyTickets, supRate, supReply } from '../api/support';
import { HELP_TOPICS, SUPPORT_CATEGORIES, appForRole, canMarkSolved, statusLabel, validateReply, validateRequest } from '../support/supportLogic';

type Mode = { kind: 'list' } | { kind: 'new' } | { kind: 'thread'; id: number };

// Ask ETEL support from inside the app: write a request, read the answers, reply, mark it solved and rate it. These are the same requests the staff
// see in Admin > Support desk (and the web Help page shows), so nothing is lost between the app and the desk.
export default function SupportScreen() {
  const { styles } = useSupportStyles();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  // A common question tapped on the Help page starts a new request with its title filled in.
  const asked = (useRoute().params as { topic?: string } | undefined)?.topic;
  const topic = HELP_TOPICS.find((q) => q.key === asked);
  const [mode, setMode] = useState<Mode>(topic ? { kind: 'new' } : { kind: 'list' });
  const back = () => (mode.kind === 'list' ? navigation.goBack() : setMode({ kind: 'list' }));
  return (
    <ScrollView style={styles.container} contentContainerStyle={[styles.content, { paddingTop: Math.max(insets.top, 24) + 12 }]} keyboardShouldPersistTaps="handled">
      <ScreenHeader title={mode.kind === 'new' ? 'Ask for help' : 'Support'} sub={mode.kind === 'list' ? 'We answer here, in the app.' : undefined} onBack={back} />
      {mode.kind === 'list' && <ListView onNew={() => setMode({ kind: 'new' })} onOpen={(id) => setMode({ kind: 'thread', id })} />}
      {mode.kind === 'new' && <NewView topic={topic} onSent={(id) => setMode({ kind: 'thread', id })} />}
      {mode.kind === 'thread' && <ThreadView id={mode.id} />}
    </ScrollView>
  );
}

function ListView({ onNew, onOpen }: { onNew: () => void; onOpen: (id: number) => void }) {
  const cal = useCalendar();
  const { styles, p } = useSupportStyles();
  const { lang: listLang } = useLanguage();
  const [tickets, setTickets] = useState<SupTicket[] | null>(null);
  const [meta, setMeta] = useState<SupMeta | null>(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try {
      const [t, m] = await Promise.all([supMyTickets(), supMeta()]);
      setTickets(t.tickets);
      setMeta(m);
      setErr('');
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : 'Could not load your requests.');
      setTickets((cur) => cur || []);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return (
    <View>
      {meta && !meta.enabled ? (
        <View style={styles.card}>
          <Text style={styles.cardBody}>New requests are paused right now. Please try again later, or use the contacts on the Help page.</Text>
        </View>
      ) : (
        <Pressable style={styles.primary} onPress={onNew} accessibilityRole="button" accessibilityLabel="New request">
          <Text style={styles.primaryText}>Ask for help</Text>
        </Pressable>
      )}
      <Text style={styles.sectionTitle}>My requests</Text>
      {err ? <Text style={styles.error}>{err}</Text> : null}
      {tickets === null ? (
        <ActivityIndicator color={p.gold} style={{ marginTop: 20 }} />
      ) : tickets.length === 0 ? (
        <View style={[styles.card, styles.empty]}>
          <Ionicons name="chatbubble-ellipses-outline" size={32} color={p.goldStrong} />
          <Text style={styles.emptyTitle}>You have no requests yet.</Text>
          <Text style={styles.cardBody}>Tap a request to read the answers.</Text>
        </View>
      ) : (
        tickets.map((t) => (
          <Pressable key={t.id} onPress={() => onOpen(t.id)} accessibilityRole="button" accessibilityLabel={t.subject} style={styles.rowWrap}>
            <View style={styles.ticket}>
              <View style={styles.row}>
                <View style={[styles.statusDot, { backgroundColor: t.status === 'solved' || t.status === 'closed' ? p.ok : t.status === 'pending' ? p.gold : p.textMuted }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{t.subject}</Text>
                  <Text style={styles.rowSub}>{t.ref + ' - ' + statusLabel(t.status) + ' - ' + fmtStamp(t.updated_at, cal, listLang === 'am')}</Text>
                </View>
                {t.unread ? <View style={styles.dot} accessibilityLabel="New reply" /> : null}
              </View>
            </View>
          </Pressable>
        ))
      )}
      <Pressable style={styles.link} onPress={() => { setRefreshing(true); load().finally(() => setRefreshing(false)); }} accessibilityRole="button">
        <Text style={styles.linkText}>{refreshing ? 'Refreshing...' : 'Refresh'}</Text>
      </Pressable>
    </View>
  );
}

function NewView({ topic, onSent }: { topic?: { category: string; title: string }; onSent: (id: number) => void }) {
  const session = useSession();
  const { lang } = useLanguage();
  const { styles, p } = useSupportStyles();
  const [category, setCategory] = useState(topic ? topic.category : 'other');
  const [subject, setSubject] = useState(topic ? translate(topic.title, lang) : '');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  async function send() {
    const v = validateRequest(subject, body);
    if (v) { setErr(v); return; }
    setBusy(true); setErr('');
    try {
      const t = await supCreate({ app: appForRole(session?.role), category, subject: subject.trim(), body: body.trim(), lang });
      onSent(t.id);
    } catch (e) {
      setErr(e instanceof Error && e.message ? e.message : 'Could not send your request. Check your connection and try again.');
      setBusy(false);
    }
  }
  return (
    <View>
      <Text style={styles.label}>What is it about?</Text>
      <View style={styles.chips}>
        {SUPPORT_CATEGORIES.map((c) => (
          <Pressable key={c.key} onPress={() => setCategory(c.key)} style={[styles.chip, category === c.key && styles.chipOn]} accessibilityRole="button" accessibilityState={{ selected: category === c.key }}>
            <Text style={[styles.chipText, category === c.key && styles.chipTextOn]}>{c.label}</Text>
          </Pressable>
        ))}
      </View>
      {category === 'safety' ? <Text style={styles.warn}>In an emergency use the SOS button, it alerts staff at once.</Text> : null}
      <Text style={styles.label}>Short title</Text>
      <TextInput style={styles.input} value={subject} onChangeText={setSubject} maxLength={160} placeholder="For example: My payout did not arrive" placeholderTextColor={p.textMuted} />
      <Text style={styles.label}>What happened?</Text>
      <TextInput style={[styles.input, styles.multiline]} value={body} onChangeText={setBody} maxLength={4000} multiline placeholder="Tell us what happened, with the date and the trip or order number if you have it." placeholderTextColor={p.textMuted} textAlignVertical="top" />
      {err ? <Text style={styles.error}>{err}</Text> : null}
      <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} onPress={send} disabled={busy} accessibilityRole="button">
        <Text style={styles.primaryText}>{busy ? 'Sending...' : 'Send'}</Text>
      </Pressable>
    </View>
  );
}

function ThreadView({ id }: { id: number }) {
  const cal = useCalendar();
  const { styles, p } = useSupportStyles();
  const { lang: threadLang } = useLanguage();
  const [data, setData] = useState<{ ticket: SupTicket; messages: SupMessage[]; can_rate: boolean; can_reply: boolean } | null>(null);
  const [err, setErr] = useState('');
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { setData(await supGet(id)); setErr(''); } catch (e) { setErr(e instanceof Error && e.message ? e.message : 'Could not load this request.'); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  async function sendReply() {
    const v = validateReply(reply);
    if (v) { setErr(v); return; }
    setBusy(true); setErr('');
    try { await supReply(id, reply.trim()); setReply(''); await load(); } catch (e) { setErr(e instanceof Error && e.message ? e.message : 'Could not send your message.'); }
    setBusy(false);
  }
  function solved() {
    Alert.alert('Mark as solved?', 'Only do this if your problem is solved. You can still write again later.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, solved', onPress: async () => { try { await supClose(id); await load(); } catch (e) { setErr(e instanceof Error && e.message ? e.message : 'Could not save.'); } } },
    ]);
  }
  async function rate(n: number) {
    try { await supRate(id, n); await load(); } catch (e) { setErr(e instanceof Error && e.message ? e.message : 'Could not save your rating.'); }
  }
  if (!data) return err ? <Text style={styles.error}>{err}</Text> : <ActivityIndicator color={p.gold} style={{ marginTop: 20 }} />;
  const t = data.ticket;
  return (
    <View>
      <Text style={styles.title}>{t.subject}</Text>
      <Text style={styles.rowSub}>{t.ref + ' - ' + statusLabel(t.status)}</Text>
      <View style={{ marginTop: 12 }}>
        {data.messages.map((m, i) => (
          <View key={i} style={[styles.bubble, m.from === 'me' ? styles.mine : m.from === 'support' ? styles.theirs : styles.system]}>
            <Text style={styles.bubbleWho}>{m.from === 'me' ? 'You' : m.from === 'support' ? 'ETEL support' : 'Note'}</Text>
            <Text style={styles.bubbleText}>{m.body}</Text>
            <Text style={styles.bubbleTime}>{fmtStamp(m.at, cal, threadLang === 'am')}</Text>
          </View>
        ))}
      </View>
      {err ? <Text style={styles.error}>{err}</Text> : null}
      {data.can_reply ? (
        <View>
          <TextInput style={[styles.input, styles.multiline, { minHeight: 80 }]} value={reply} onChangeText={setReply} maxLength={4000} multiline placeholder="Write a message" placeholderTextColor={p.textMuted} textAlignVertical="top" />
          <Pressable style={[styles.primary, busy && { opacity: 0.6 }]} onPress={sendReply} disabled={busy} accessibilityRole="button"><Text style={styles.primaryText}>{busy ? 'Sending...' : 'Send'}</Text></Pressable>
        </View>
      ) : (
        <Text style={styles.cardBody}>This request is closed. Please open a new one if you need more help.</Text>
      )}
      {canMarkSolved(t.status) ? (
        <Pressable style={styles.secondary} onPress={solved} accessibilityRole="button"><Text style={styles.secondaryText}>My problem is solved</Text></Pressable>
      ) : null}
      {data.can_rate ? (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>How was our help?</Text>
          <View style={styles.stars}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable key={n} onPress={() => rate(n)} accessibilityRole="button" accessibilityLabel={n + (n === 1 ? ' star' : ' stars')}><Ionicons name="star-outline" size={32} color={p.goldStrong} /></Pressable>
            ))}
          </View>
        </View>
      ) : t.rating ? <Text style={styles.rowSub}>{'Your rating: ' + t.rating + ' of 5'}</Text> : null}
    </View>
  );
}
