import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { Hex, hexCorners, hexLook } from '../driver/homeLogic';
import type { CourierPoint } from './homeActions';
import { nativeCourier } from './nativeCourier';

const HAWASSA = { lat: 7.0621, lng: 38.4761 };
const region = (at: { lat: number; lng: number }, span: number) => ({
  latitude: at.lat,
  longitude: at.lng,
  latitudeDelta: span,
  longitudeDelta: span,
});
const point = (at: { lat: number; lng: number }) => ({ latitude: at.lat, longitude: at.lng });
const paint = (featureType: string, elementType: string, color: string) => ({ featureType, elementType, stylers: [{ color }] });
const DARK_MAP = [
  paint('all', 'geometry', '#161B24'),
  paint('all', 'labels.text.fill', '#8F99AD'),
  paint('all', 'labels.text.stroke', '#161B24'),
  paint('water', 'geometry', '#10273F'),
  paint('road', 'geometry', '#212835'),
  paint('road.arterial', 'geometry', '#2A3242'),
  paint('road.highway', 'geometry', '#2A3242'),
  paint('poi.park', 'geometry', '#17261C'),
  { featureType: 'poi.business', elementType: 'all', stylers: [{ visibility: 'off' }] },
];
const LIGHT_MAP = [{ featureType: 'poi.business', elementType: 'all', stylers: [{ visibility: 'off' }] }];

function vehicleImage(type: string | null | undefined): ImageSourcePropType | null {
  const name = String(type || '').toLowerCase().replace(/[^a-z]/g, '');
  if (/bajaj|tuk|rickshaw|tricycle/.test(name)) return require('../../assets/vehicles/bajaj.png');
  if (/qute|quadricycle/.test(name)) return require('../../assets/vehicles/qute.png');
  if (/minibus|van/.test(name)) return require('../../assets/vehicles/minibus.png');
  if (/electric|ev/.test(name)) return require('../../assets/vehicles/ev_car.png');
  if (/car|sedan/.test(name)) return require('../../assets/vehicles/car.png');
  if (/motor|moto|bike/.test(name)) return require('../../assets/vehicles/moto.png');
  return null;
}

export default function CourierHomeMap({ place, vehicleType, hexes, hexSize, target, pins, road, follow, bearing, onDrag, cover }: {
  place: CourierPoint | null;
  vehicleType: string | null | undefined;
  hexes: Hex[];
  hexSize: number;
  target: { at: { lat: number; lng: number }; n: number } | null;
  pins?: { key: string; at: { lat: number; lng: number }; title: string; color: string }[];
  road?: { lat: number; lng: number }[] | null;
  follow?: boolean;   // the camera stays on the courier (full screen)
  bearing?: number;   // which way the road goes where the courier is
  onDrag?: () => void;
  cover?: number;     // how much of the bottom a sheet covers, so the whole road is seen above it
}) {
  const { p, mode } = useTheme();
  const { t } = useLanguage();
  const map = useRef<MapView>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(true);
  const [vehicleDrawn, setVehicleDrawn] = useState(false);
  const centered = useRef(false);
  const vehicle = vehicleImage(vehicleType);

  useEffect(() => {
    let live = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (live) setReduceMotion(enabled);
    }).catch((error: unknown) => {
      console.warn('Could not read the reduced-motion setting.', error);
      if (live) setReduceMotion(true);
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => setVehicleDrawn(false), [vehicle]);

  useEffect(() => {
    let live = true;
    nativeCourier.mapOpens().then((ok) => {
      if (live) {
        setOpen(ok);
        setFailed(!ok);
      }
    });
    return () => {
      live = false;
      nativeCourier.mapIsFine();
    };
  }, []);

  const moveTo = useCallback((at: { lat: number; lng: number }, span: number) => {
    const next = region(at, span);
    if (reduceMotion) map.current?.setRegion(next);
    else map.current?.animateToRegion(next, 200);
  }, [reduceMotion]);

  useEffect(() => {
    if (!ready || !place || centered.current || follow) return;
    centered.current = true;
    moveTo(place, 0.03);
  }, [ready, place, moveTo]);

  useEffect(() => {
    if (ready && target) moveTo(target.at, 0.02);
  }, [ready, target, moveTo]);

  // A new road is shown whole once; while following, the camera stays on the courier and turns with the road.
  const fitted = useRef('');
  const roadKey = road && road.length > 1 ? road.length + ':' + road[road.length - 1].lat + ',' + road[road.length - 1].lng : '';
  useEffect(() => {
    if (!ready || follow || !road || !roadKey || fitted.current === roadKey) return;
    fitted.current = roadKey;
    map.current?.fitToCoordinates(road.map(point), { edgePadding: { top: 170, right: 60, bottom: (cover || 0) + 30, left: 60 }, animated: !reduceMotion });
  }, [ready, follow, roadKey]);
  const turned = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (follow && place) {
      turned.current = true;
      map.current?.animateCamera({ center: point(place), heading: bearing || 0, zoom: 17 }, { duration: reduceMotion ? 0 : 400 });
    } else if (!follow && turned.current) {
      turned.current = false;
      map.current?.animateCamera({ heading: 0 }, { duration: 0 });
    }
  }, [ready, follow, place?.lat, place?.lng, bearing]);

  const current = place && Date.now() - place.at < 5 * 60 * 1000 ? place : null;
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: mode === 'dark' ? '#161B24' : '#EEF0EC' }]}>
      {open ? (
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={StyleSheet.absoluteFill}
          initialRegion={region(place || HAWASSA, place ? 0.03 : 0.06)}
          onMapReady={() => {
            nativeCourier.mapIsFine();
            setReady(true);
            setFailed(false);
          }}
          userInterfaceStyle="light" // the base map never follows the phone: our own switch picks the colours
          customMapStyle={mode === 'dark' ? DARK_MAP : LIGHT_MAP}
          showsUserLocation={false}
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          onPanDrag={onDrag}>
          {ready ? hexes.filter((h) => typeof h.q === 'number' && typeof h.r === 'number').map((h) => {
            const look = hexLook(h.heat);
            return <Polygon key={h.q + ':' + h.r} coordinates={hexCorners(h.q, h.r, hexSize)} fillColor={look.fill} strokeColor={look.line} strokeWidth={look.width} />;
          }) : null}
          {ready && road && road.length > 1 ? <Polyline key="road" coordinates={road.map(point)} strokeColor={p.blue} strokeWidth={7} /> : null}
          {ready ? pins?.map((pin) => <Marker key={pin.key} coordinate={point(pin.at)} title={pin.title} pinColor={pin.color} />) : null}
          {ready && current && vehicle ? (
            <Marker coordinate={point(current)} anchor={{ x: 0.5, y: 0.5 }} flat tracksViewChanges={!vehicleDrawn}>
              <View style={styles.vehicle}>
                <Image
                  source={vehicle}
                  resizeMode="contain"
                  style={{ width: 42, height: 42, transform: [{ rotate: `${current.heading ?? 0}deg` }] }}
                  accessibilityLabel={t('Your vehicle')}
                  onLoad={() => setTimeout(() => setVehicleDrawn(true), 500)}
                />
              </View>
            </Marker>
          ) : null}
        </MapView>
      ) : null}
      {failed ? (
        <View style={[styles.mapNote, { backgroundColor: p.surface, borderColor: p.border }]}>
          <Text style={[styles.mapNoteText, { color: p.text }]}>{t('The map is not available. Open web Courier to continue.')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  vehicle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  mapNote: {
    position: 'absolute',
    top: 120,
    left: 24,
    right: 24,
    padding: 14,
    borderWidth: 1,
    borderRadius: 14,
  },
  mapNoteText: { fontSize: 14, lineHeight: 21, textAlign: 'center' },
});
