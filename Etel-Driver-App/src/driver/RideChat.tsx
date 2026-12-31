import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text as Plain, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pingTyping } from '../api/chat';
import { Text, TextInput, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { addMessages, arrived, lastId, Msg, QUICK } from './chatLogic';
import { noAnswer } from './homeLogic';
import { Choice, styles as parts } from './MoneyParts';
import { readChat, sendOnce } from './offerActions';
import { leaves } from './offersLogic';
import Page from './Page';
import { useEvery } from './useOffers';

const TYPING_MS = 2500;
interface Mine { body: string; after: number; state: 'sending' | 'failed'; why: string } // the message that is on its way: one at a time

// The chat with the rider of this trip. It lies over the trip; the trip and its GPS go on below it.
export default function RideChat({ ride, name, top, shown, onBack, onSos }: { ride: number; name: string; top: number; shown: boolean; onBack: () => void; onSos: () => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [list, setList] = useState<Msg[]>([]);
  const [known, setKnown] = useState<'no' | 'yes' | 'fail'>('no');
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [mine, setMine] = useState<Mine | null>(null);
  const now = useRef<Msg[]>([]);
  const alive = useRef(true);
  const pinged = useRef(0);
  const box = useRef<ScrollView>(null);
  const low = useRef(true); // the page shows the last message: follow new ones
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const read = useCallback(async () => {
    try {
      const r = await readChat(ride, lastId(now.current));
      if (!alive.current) return;
      now.current = addMessages(now.current, r.messages || []);
      setList(now.current);
      setTyping(!!r.other_typing);
      setKnown('yes');
    } catch {
      if (alive.current) setKnown((k) => (k === 'yes' ? k : 'fail'));
    }
  }, [ride]);
  useEffect(() => { read(); }, [read]);
  useEvery(read, 3000, shown);
  const came = !!mine && arrived(list, mine.body, mine.after); // it is in the list already
  useEffect(() => { if (came && mine?.state === 'failed') setMine(null); }, [came, mine]);

  const send = async (m: Mine, again: boolean) => {
    setMine({ ...m, state: 'sending', why: '' });
    low.current = true;
    try {
      await sendOnce(ride, m.body, m.after, again);
      await read();
      if (alive.current) setMine(null);
    } catch (e) {
      if (alive.current) setMine({ ...m, state: 'failed', why: noAnswer(e) || !(e instanceof Error) || !e.message ? 'No answer. Tap to check and send again.' : `${t(e.message)} ${t('Tap to send again.')}` });
    }
  };
  const start = (body: string) => {
    const words = body.trim();
    if (!words || mine) return;
    tap();
    setText('');
    send({ body: words, after: lastId(now.current), state: 'sending', why: '' }, false);
  };
  const write = (s: string) => {
    setText(s);
    if (!s.trim() || Date.now() - pinged.current < TYPING_MS) return;
    pinged.current = Date.now();
    pingTyping(ride).catch(() => {});
  };
  const off = !!mine || !text.trim();
  return (
    <Page top={top} hidden={false} title={name} sub={typing ? 'The rider is writing' : undefined} onBack={onBack} onSos={onSos} own>
      <ScrollView ref={box} style={parts.flex} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" scrollEventThrottle={100}
        onScroll={({ nativeEvent: e }) => { low.current = e.contentOffset.y + e.layoutMeasurement.height > e.contentSize.height - 80; }}
        onContentSizeChange={() => { if (low.current) box.current?.scrollToEnd({ animated: false }); }}>
        {known === 'no' ? <ActivityIndicator color={p.gold} size="large" style={parts.load} /> : null}
        {known === 'fail' ? <Text style={[parts.sub, styles.mid, { color: p.textSecondary }]}>Could not load the messages. We try again.</Text> : null}
        {known === 'yes' && !list.length && !mine ? <Text style={[parts.sub, styles.mid, { color: p.textSecondary }]}>No messages yet. Write to the rider.</Text> : null}
        {list.map((m) => <Bubble key={m.id} own={m.sender_role === 'driver'} body={m.body} under={leaves(m.sent_at)} />)}
        {mine && !came ? (
          <Pressable disabled={mine.state === 'sending'} onPress={() => send(mine, true)} accessibilityRole="button">
            <Bubble own body={mine.body} under={mine.state === 'sending' ? t('Sending') : t(mine.why)} bad={mine.state === 'failed'} />
          </Pressable>
        ) : null}
        {mine?.state === 'failed' && !came ? (
          <Pressable onPress={() => { setText(mine.body); setMine(null); }} accessibilityRole="button" style={styles.take}><Text style={[parts.sub, { color: p.blueText, fontFamily: font.bold }]}>Change the message</Text></Pressable>
        ) : null}
      </ScrollView>
      <View style={{ paddingBottom: Math.max(insets.bottom, 10) }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quick} style={styles.quickRow} keyboardShouldPersistTaps="handled">
          {QUICK.map((q) => <Choice key={q} label={q} on={false} onPress={() => start(t(q))} />)}
        </ScrollView>
        <View style={styles.write}>
          <TextInput value={text} onChangeText={write} maxLength={500} multiline placeholder="Write a message" placeholderTextColor={p.textMuted} accessibilityLabel={t('Write a message')} style={[styles.input, { color: p.text, borderColor: p.border, backgroundColor: p.surface }]} />
          <Pressable onPress={() => start(text)} disabled={off} accessibilityRole="button" accessibilityLabel={t('Send')} style={[styles.send, { backgroundColor: p.goldFill }, off && styles.off]}>
            <Ionicons name="send" size={20} color={p.onGold} />
          </Pressable>
        </View>
      </View>
    </Page>
  );
}

// Plain: the words of a person are shown as they were written, never translated.
function Bubble({ own, body, under, bad }: { own: boolean; body: string; under: string; bad?: boolean }) {
  const { p } = useTheme();
  return (
    <View style={[styles.bubble, own ? [styles.own, { backgroundColor: p.blueBg }] : { backgroundColor: p.surface, borderColor: p.border, borderWidth: 1 }]}>
      <Plain style={[styles.body, { color: p.text }]}>{body}</Plain>
      {under ? <Text style={[parts.small, { color: bad ? p.danger : p.textSecondary }]}>{under}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
  mid: { textAlign: 'center', marginTop: 24 },
  bubble: { maxWidth: '82%', alignSelf: 'flex-start', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
  own: { alignSelf: 'flex-end' },
  body: { fontSize: 16, lineHeight: 24, fontFamily: font.regular },
  take: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  quickRow: { flexGrow: 0 },
  quick: { paddingHorizontal: 18, paddingVertical: 8, gap: 8 },
  write: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 18 },
  input: { flex: 1, minHeight: 52, maxHeight: 120, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, fontFamily: font.regular },
  send: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.5 },
});
