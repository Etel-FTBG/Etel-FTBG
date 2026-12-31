import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import { Gold, Say } from './Bits';
import { Card, Field, Note, Row, Section, styles as parts, Wait } from './MoneyParts';
import Page, { OverProps } from './Page';
import { changeVehicleOnce, readChange, readPhotos, readTypes } from './profileActions';
import { today, Vehicle, vehicleForm, vehicleName, vehicleProblem, vehicleTypes } from './profileLogic';
import { VehiclePic } from './ProfileParts';
import type { HomeData } from './useDriverHome';
import { useLoad, useSend } from './useMoney';

interface Props extends OverProps {
  user: number;
  driver: HomeData['driver'];
  onBack: () => void;
  onBusy: (busy: boolean) => void;
  onChanged: () => void;
  onPhotos: () => void;
}

// The vehicle of the driver. A change waits for the office; until then the driver goes on with the vehicle of now.
export default function VehiclePage({ top, hidden, user, driver, onBack, onBusy, onChanged, onPhotos }: Props) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const was = vehicleForm(driver);
  const [v, setV] = useState<Vehicle>(was);
  const types = useLoad(user, 'types', readTypes);
  const change = useLoad(user, 'change', readChange);
  const photos = useLoad(user, 'photos', readPhotos);
  const { busy, say, setSay, ask } = useSend(onBusy);
  const set = (k: keyof Vehicle) => (text: string) => setV((x) => ({ ...x, [k]: text }));
  const waits = change.data?.status === 'pending';
  const reload = () => { types.reload(); change.reload(); photos.reload(); };
  const send = () => {
    const wrong = vehicleProblem(v, was, today());
    if (wrong) return setSay({ text: wrong, bad: true });
    ask('Send this change?', 'The office checks it first. Until then you drive with the vehicle you have now.', 'Send', async () => {
      const done = await changeVehicleOnce(v);
      await change.reload();
      onChanged();
      return { text: done === 'review' ? 'Sent. The office checks it.' : 'Saved.' };
    });
  };
  // Before the first answer about a waiting change nothing can be sent: the server would refuse a second one.
  const known = useRef(false);
  if (change.fresh) known.current = true;
  if (!types.data || !known.current) {
    return <Page top={top} hidden={hidden} title="Vehicle" onBack={onBack}><Wait fail={types.fail || change.fail} onRetry={reload} /></Page>;
  }
  return (
    <Page top={top} hidden={hidden} title="Vehicle" onBack={onBack} onRefresh={reload}>
      {waits ? (
        <Card>
          <Section>Waiting for the office</Section>
          <Text style={[parts.sub, { color: p.text }]}>{[t(vehicleName(change.data?.requested_vehicle_type)), change.data?.requested_vehicle_plate].filter(Boolean).join(' · ')}</Text>
          <Note>You can send another change after the office has checked this one.</Note>
        </Card>
      ) : null}
      {change.data?.status === 'rejected' ? (
        <Card>
          <Section>Your last change was not accepted</Section>
          {change.data.reject_reason ? <Text style={[parts.sub, { color: p.text }]}>{change.data.reject_reason}</Text> : null}
        </Card>
      ) : null}
      <View>
        <Row first icon="camera-outline" title="Vehicle photos" sub={photos.data?.complete ? 'Front, side and back are sent' : 'Send front, side and back'} onPress={onPhotos} />
      </View>
      {waits ? null : (
        <View style={parts.page}>
          <Section>Change the vehicle</Section>
          <View style={styles.types} accessibilityRole="radiogroup">
            {vehicleTypes(types.data, was.type).map((k) => {
              const on = k === v.type;
              return (
                <Pressable key={k} onPress={() => { tap(); set('type')(k); }} disabled={busy} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.type, { borderColor: on ? p.blue : p.border, backgroundColor: on ? p.blueBg : p.surface }]}>
                  <VehiclePic type={k} />
                  <Text style={[parts.sub, { color: on ? p.blueText : p.text, fontFamily: on ? font.bold : font.regular }]} numberOfLines={1}>{vehicleName(k)}</Text>
                </Pressable>
              );
            })}
          </View>
          <Field label="Plate number" value={v.plate} onChangeText={set('plate')} autoCapitalize="characters" autoCorrect={false} maxLength={50} editable={!busy} />
          <Field label="Make and model" value={v.make} onChangeText={set('make')} maxLength={100} editable={!busy} />
          <View style={styles.two}>
            <View style={parts.flex}><Field label="Colour" value={v.color} onChangeText={set('color')} maxLength={50} editable={!busy} /></View>
            <View style={parts.flex}><Field label="Year" value={v.year} onChangeText={set('year')} keyboardType="number-pad" maxLength={4} editable={!busy} /></View>
          </View>
        </View>
      )}
      {say ? <Say text={say.text} bad={say.bad} /> : null}
      {waits ? null : <Gold label={busy ? 'Sending' : 'Send the change'} onPress={send} busy={busy} />}
      {waits ? null : <Note>Only the vehicle changes here. Your licence stays as it is.</Note>}
    </Page>
  );
}

const styles = StyleSheet.create({
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  type: { width: '31%', flexGrow: 1, borderWidth: 1, borderRadius: 14, alignItems: 'center', paddingVertical: 8, gap: 2 },
  two: { flexDirection: 'row', gap: 8 },
});
