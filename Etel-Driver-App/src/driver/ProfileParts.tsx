import React from 'react';
import { Image, ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Text, useLanguage } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { tap } from '../utils/haptics';
import type { Icon } from './Bits';
import { styles as parts } from './MoneyParts';
import { DOC_WORD, DocState, vehiclePic } from './profileLogic';

// The parts that the Profile pages share: a document row, a fact, the vehicle picture, a photo to add.
export const VEHICLE_PICS: Record<string, ImageSourcePropType> = {
  bajaj: require('../../assets/vehicles/bajaj.png'),
  qute: require('../../assets/vehicles/qute.png'),
  car: require('../../assets/vehicles/car.png'),
  moto: require('../../assets/vehicles/moto.png'),
  ev_car: require('../../assets/vehicles/ev_car.png'),
  minibus: require('../../assets/vehicles/minibus.png'),
};
export function VehiclePic({ type }: { type: unknown }) {
  const { p } = useTheme();
  const pic = VEHICLE_PICS[vehiclePic(type)];
  return pic ? <Image source={pic} style={styles.pic} resizeMode="contain" accessible={false} /> : <View style={[styles.pic, styles.mid]}><Ionicons name="car-outline" size={32} color={p.textSecondary} /></View>;
}

// A document with its state. A document in review cannot be sent again: no onPress.
export function DocRow({ icon, name, sub, state, onPress, first }: { icon: string; name: string; sub: string; state: DocState; onPress?: () => void; first?: boolean }) {
  const { p } = useTheme();
  const colour = state === 'ok' ? p.ok : state === 'soon' ? p.warnText : state === 'review' ? p.blueText : p.danger;
  return (
    <Pressable onPress={onPress ? () => { tap(); onPress(); } : undefined} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} style={[parts.row, parts.item, { borderColor: p.border }, first && parts.first]}>
      <Ionicons name={icon as Icon} size={24} color={p.textSecondary} />
      <View style={parts.flex}>
        <Text style={[parts.strong, { color: p.text }]}>{name}</Text>
        <Text style={[parts.small, { color: p.textSecondary }]}>{sub}</Text>
      </View>
      <Text style={[styles.state, { color: colour }]}>{DOC_WORD[state]}</Text>
    </Pressable>
  );
}
// Something to know, not a button.
export function Fact({ icon, title, sub }: { icon: Icon; title: string; sub: string }) {
  const { p } = useTheme();
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={24} color={p.blueText} />
      <View style={parts.flex}>
        <Text style={[parts.strong, { color: p.text }]}>{title}</Text>
        <Text style={[parts.sub, { color: p.textSecondary }]}>{sub}</Text>
      </View>
    </View>
  );
}

// One photo: with the camera or from the gallery. Without the camera permission the gallery still works.
export function PhotoPick({ title, sub, uri, off, onPick, onFail }: { title: string; sub: string; uri: string; off: boolean; onPick: (uri: string) => void; onFail: (text: string) => void }) {
  const { p } = useTheme();
  const { t } = useLanguage();
  const pick = async (camera: boolean) => {
    tap();
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return onFail('The camera is not allowed. Choose a photo from the gallery.');
      const r = await (camera ? ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 }) : ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 }));
      if (!r.canceled && r.assets?.[0]) onPick(r.assets[0].uri);
    } catch {
      onFail(camera ? 'Could not open the camera. Choose a photo from the gallery.' : 'Could not open your photos. Try again.');
    }
  };
  const button = (icon: Icon, label: string, camera: boolean) => (
    <Pressable onPress={() => pick(camera)} disabled={off} accessibilityRole="button" accessibilityLabel={`${t(title)}, ${t(label)}`} style={[styles.pick, { borderColor: p.border }, off && styles.off]}>
      <Ionicons name={icon} size={22} color={p.blueText} />
    </Pressable>
  );
  return (
    <View style={[styles.photo, { borderColor: uri ? p.blue : p.border, backgroundColor: p.surface }]}>
      {uri ? <Image source={{ uri }} style={styles.thumb} accessibilityLabel={t(title)} /> : <View style={[styles.thumb, styles.mid, { backgroundColor: p.surfaceAlt }]}><Ionicons name="image-outline" size={24} color={p.textMuted} /></View>}
      <View style={parts.flex}>
        <Text style={[parts.strong, { color: p.text }]}>{title}</Text>
        <Text style={[parts.small, { color: uri ? p.blueText : p.textSecondary }]}>{uri ? 'Photo added' : sub}</Text>
      </View>
      {button('camera-outline', 'Take a photo', true)}
      {button('images-outline', 'From the gallery', false)}
    </View>
  );
}

const styles = StyleSheet.create({
  pic: { width: 72, height: 54 },
  mid: { alignItems: 'center', justifyContent: 'center' },
  state: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  fact: { flexDirection: 'row', gap: 12, paddingVertical: 6 },
  photo: { minHeight: 72, borderWidth: 1, borderRadius: 14, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  thumb: { width: 52, height: 52, borderRadius: 10 },
  pick: { width: 46, height: 46, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.5 },
});
