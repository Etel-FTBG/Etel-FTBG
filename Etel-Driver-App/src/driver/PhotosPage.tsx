import React, { useRef, useState } from 'react';
import { uploadImage } from '../api/upload';
import { Gold, Say } from './Bits';
import { Note } from './MoneyParts';
import Page, { OverProps } from './Page';
import { savePhotosOnce, Sides } from './profileActions';
import { PhotoPick } from './ProfileParts';
import { useSend } from './useMoney';

const SIDES: { key: keyof Sides; title: string; sub: string }[] = [
  { key: 'front', title: 'Front side', sub: 'With the plate' },
  { key: 'side', title: 'One long side', sub: 'The whole vehicle' },
  { key: 'back', title: 'Back side', sub: 'With the plate' },
];

// Three photos of the vehicle. All three are sent together, as on the web.
export default function PhotosPage({ top, hidden, onBack, onBusy, onSent }: OverProps & { onBack: () => void; onBusy: (busy: boolean) => void; onSent: () => void }) {
  const [uris, setUris] = useState<Sides>({ front: '', side: '', back: '' });
  const up = useRef<Record<string, string>>({}); // photos that are on the server already: a second try does not send them again
  const { busy, say, setSay, run } = useSend(onBusy);
  const send = () => {
    if (SIDES.some((s) => !uris[s.key])) return setSay({ text: 'Add all three photos: front, side and back.', bad: true });
    setSay(null);
    run(async () => {
      const urls: Sides = { front: '', side: '', back: '' };
      for (const { key } of SIDES) {
        const name = key + uris[key];
        if (!up.current[name]) up.current[name] = await uploadImage(uris[key], 'vehicle_' + key);
        urls[key] = up.current[name];
      }
      await savePhotosOnce(urls);
      onSent();
      return null;
    });
  };
  return (
    <Page top={top} hidden={hidden} title="Vehicle photos" onBack={onBack}>
      <Note>Take the photos outside, in daylight. The plate must be easy to read.</Note>
      {SIDES.map((s) => <PhotoPick key={s.key} title={s.title} sub={s.sub} uri={uris[s.key]} off={busy} onPick={(uri) => { setUris((x) => ({ ...x, [s.key]: uri })); setSay(null); }} onFail={(text) => setSay({ text, bad: true })} />)}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      <Gold icon="send-outline" label={busy ? 'Sending' : 'Send the photos'} onPress={send} busy={busy} />
    </Page>
  );
}
