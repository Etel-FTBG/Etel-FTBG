import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { uploadImage } from '../api/upload';
import { useCalendar } from '../calendar/calendarSetting';
import { Calendar, fmtDate } from '../calendar/dateFormat';
import { useTheme } from '../theme/ThemeContext';
import { Gold, Say } from './Bits';
import { Choice, Field, Note, styles as parts } from './MoneyParts';
import Page, { OverProps } from './Page';
import { sendDocOnce } from './profileActions';
import { DocKey, docProblem, DOCS, today, typedDate } from './profileLogic';
import { PhotoPick } from './ProfileParts';
import { useSend } from './useMoney';

// One document: the end date that is on it, and a photo. The office checks it before it counts.
export default function DocPage({ top, hidden, doc, onBack, onBusy, onSent }: OverProps & { doc: DocKey; onBack: () => void; onBusy: (busy: boolean) => void; onSent: () => void }) {
  const { p } = useTheme();
  const { t, lang } = useLanguage();
  const am = lang === 'am';
  const mine = useCalendar();
  const [cal, setCal] = useState<Calendar>(mine);
  const [d, setD] = useState('');
  const [m, setM] = useState('');
  const [y, setY] = useState('');
  const [photo, setPhoto] = useState('');
  const sent = useRef<{ uri: string; url: string } | null>(null); // a photo that is on the server is not sent again
  const { busy, say, setSay, ask } = useSend(onBusy);
  const it = DOCS.find((x) => x.key === doc) || DOCS[0];
  const date = typedDate(d, m, y, cal);
  const other: Calendar = cal === 'ethiopian' ? 'gregorian' : 'ethiopian';
  const words = date ? `${fmtDate(date, cal, am)} (${fmtDate(date, other, am)})` : '';
  const send = () => {
    const wrong = docProblem(date, photo, today());
    if (wrong || !date) return setSay({ text: wrong, bad: true });
    ask('Send this document?', `${t(it.name)}\n${t('Ends')} ${words}`, 'Send', async () => {
      if (sent.current?.uri !== photo) sent.current = { uri: photo, url: await uploadImage(photo, it.photo) };
      await sendDocOnce(doc, date, sent.current.url);
      onSent();
      return null;
    });
  };
  return (
    <Page top={top} hidden={hidden} title={it.name} onBack={onBack} name={doc}>
      <Text style={[parts.strong, { color: p.text }]}>End date on the document</Text>
      <View style={parts.choices}>
        <Choice label="Gregorian" on={cal === 'gregorian'} onPress={() => setCal('gregorian')} />
        <Choice label="Ethiopian" on={cal === 'ethiopian'} onPress={() => setCal('ethiopian')} />
      </View>
      <View style={styles.date}>
        <View style={parts.flex}><Field label="Day" value={d} onChangeText={setD} keyboardType="number-pad" maxLength={2} editable={!busy} /></View>
        <View style={parts.flex}><Field label="Month" value={m} onChangeText={setM} keyboardType="number-pad" maxLength={2} editable={!busy} /></View>
        <View style={styles.year}><Field label="Year" value={y} onChangeText={setY} keyboardType="number-pad" maxLength={4} editable={!busy} /></View>
      </View>
      {words ? <Text style={[parts.sub, { color: p.blueText }]} accessibilityLiveRegion="polite">{`${t('Ends')} ${words}`}</Text> : null}
      <PhotoPick title="Photo of the document" sub="All corners and the date must be clear" uri={photo} off={busy} onPick={(uri) => { setPhoto(uri); setSay(null); }} onFail={(text) => setSay({ text, bad: true })} />
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      <Gold icon="send-outline" label={busy ? 'Sending' : 'Send for review'} onPress={send} busy={busy} />
      <Note>The office checks each document before it counts.</Note>
    </Page>
  );
}

const styles = StyleSheet.create({
  date: { flexDirection: 'row', gap: 8 },
  year: { flex: 1.4 },
});
