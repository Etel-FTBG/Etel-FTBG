import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Gold, Say } from './Bits';
import { Field, Note } from './MoneyParts';
import Page from './Page';
import { reportOnce } from './profileActions';
import { useSend } from './useMoney';

// "Report a problem" during a trip: words for the office, with the number of the trip. Danger = SOS, which stays on the screen.
export default function ProblemPage({ ride, top, onBack, onSos, onBusy }: { ride: number; top: number; onBack: () => void; onSos: () => void; onBusy: (busy: boolean) => void }) {
  const [words, setWords] = useState('');
  const [done, setDone] = useState(false);
  const { busy, say, setSay, run } = useSend(onBusy);
  const send = () => {
    if (!words.trim()) return setSay({ text: 'Write what happened first.', bad: true });
    setSay(null);
    run(async () => {
      await reportOnce(ride, words);
      setDone(true);
      return { text: 'Sent. ETEL support will look at it.' };
    });
  };
  return (
    <Page top={top} hidden={false} title="Report a problem" onBack={onBack} onSos={onSos}>
      <Note>In danger? Use SOS, not this page.</Note>
      {done ? null : <Field label="What happened?" value={words} onChangeText={setWords} multiline maxLength={500} editable={!busy} style={styles.words} />}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      {done ? null : <Gold icon="send-outline" label={busy ? 'Sending' : 'Send to ETEL support'} onPress={send} busy={busy} />}
    </Page>
  );
}

const styles = StyleSheet.create({ words: { minHeight: 120, textAlignVertical: 'top', paddingTop: 12 } });
