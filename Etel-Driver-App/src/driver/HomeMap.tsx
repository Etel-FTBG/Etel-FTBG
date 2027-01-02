import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import MapView, { Marker, Polygon, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '../theme/ThemeContext';
import { Hex, hexCorners, hexLook } from './homeLogic';
import { nativeDriver } from './nativeDriver';
import { VEHICLE_PICS } from './ProfileParts';
import { vehiclePic } from './profileLogic';
import type { Place } from './useDriverHome';

const HAWASSA: Place = { lat: 7.0621, lng: 38.4761 };
const region = (at: Place, span: number) => ({ latitude: at.lat, longitude: at.lng, latitudeDelta: span, longitudeDelta: span });

// Dark: the colours of the approved picture (land #161B24, water #10273F, roads #2A3242).
const paint = (featureType: string, elementType: string, color: string) => ({ featureType, elementType, stylers: [{ color }] });
const DARK_MAP = [
  paint('all', 'geometry', '#161B24'), paint('all', 'labels.text.fill', '#8F99AD'), paint('all', 'labels.text.stroke', '#161B24'),
  paint('water', 'geometry', '#10273F'), paint('road', 'geometry', '#212835'), paint('road.arterial', 'geometry', '#2A3242'), paint('road.highway', 'geometry', '#2A3242'),
  paint('poi.park', 'geometry', '#17261C'), { featureType: 'poi.business', elementType: 'all', stylers: [{ visibility: 'off' }] },
];
const LIGHT_MAP = [{ featureType: 'poi.business', elementType: 'all', stylers: [{ visibility: 'off' }] }];

// A ride on the map: a blue ring at the pickup, a pin at the drop-off, and the road from the server (without it a dashed straight line).
export interface MapWay { key: string; from: Place; to: Place | null; me: boolean; end?: boolean } // me = the line starts at the driver, end = `from` is the drop-off
const point = (at: Place) => ({ latitude: at.lat, longitude: at.lng });

export interface MapTarget { at: Place; n: number } // n changes for each tap, so the same place can be shown again

// The phone map with the driver's own vehicle (a blue dot when there is no picture) and the busy cells in gold. See the map guard in homeLogic.ts.
export default function HomeMap({ place, mayRead, hexes, size, top, bottom, target, way, vehicle, road, at, bearing, follow, onDrag }: { place: Place | null; mayRead: boolean; hexes: Hex[]; size: number; top: number; bottom: number; target: MapTarget | null; way: MapWay | null; vehicle: unknown; road: Place[] | null; at: Place | null; bearing: number; follow: boolean; onDrag: () => void }) {
  const { p } = useTheme();
  const map = useRef<MapView>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const centred = useRef(false);
  const pic = VEHICLE_PICS[vehiclePic(vehicle)];
  const [live, setLive] = useState<Place | null>(null);
  const [drawn, setDrawn] = useState(false); // the vehicle picture has loaded: the marker can stop redrawing

  // Only to draw the vehicle where the phone is now. Nothing here is sent to the server.
  useEffect(() => {
    if (!mayRead || !pic) return;
    let on = true;
    let sub: Location.LocationSubscription | null = null;
    Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 8, timeInterval: 4000 }, (l) => { if (on) setLive({ lat: l.coords.latitude, lng: l.coords.longitude }); })
      .then((s) => { if (on) sub = s; else s.remove(); }).catch(() => {});
    return () => { on = false; sub?.remove(); };
  }, [mayRead, !!pic]);
  useEffect(() => setDrawn(false), [pic]);
  const car = mayRead ? at || live || place : null; // in a trip `at` is the quicker position of the navigation

  useEffect(() => {
    let live = true;
    nativeDriver.mapOpens().then((ok) => { if (live && ok) setOpen(true); });
    return () => {
      live = false;
      nativeDriver.mapIsFine(); // closed in the normal way: a map that stopped the app never gets here
    };
  }, []);

  useEffect(() => {
    if (!ready || !place || centred.current) return;
    centred.current = true;
    map.current?.animateToRegion(region(place, 0.03), 400);
  }, [ready, place]);
  useEffect(() => {
    if (ready && target) map.current?.animateToRegion(region(target.at, 0.02), 400);
  }, [ready, target]);

  // Show the whole way; when the ride is gone go back to the driver. The sheet changes its height just after a ride opens, so wait a moment.
  const wayKey = way ? way.key : '';
  const had = useRef(false);
  const following = useRef(follow);
  following.current = follow;
  const [still, setStill] = useState(false); // the markers are drawn: a picture of them is enough now
  useEffect(() => {
    if (!ready) return;
    setStill(false);
    const settle = setTimeout(() => setStill(true), 1500);
    const move = setTimeout(() => {
      if (following.current) return; // the camera follows the driver
      if (way) {
        had.current = true;
        const ends = [way.from, way.to, way.me ? place : null].filter((x): x is Place => !!x).map(point);
        if (ends.length > 1) map.current?.fitToCoordinates(ends, { edgePadding: { top: 50, bottom: 50, left: 50, right: 50 }, animated: true });
        else map.current?.animateToRegion(region(way.from, 0.02), 400);
      } else if (had.current) {
        had.current = false;
        if (place) map.current?.animateToRegion(region(place, 0.03), 400);
      }
    }, 250);
    return () => {
      clearTimeout(settle);
      clearTimeout(move);
    };
  }, [ready, wayKey, bottom, p.mode]);
  // Navigation: the driver in the middle, the road ahead upwards.
  const turned = useRef(false);
  useEffect(() => {
    if (!ready) return;
    if (follow && car) {
      turned.current = true;
      map.current?.animateCamera({ center: point(car), heading: bearing, zoom: 17 }, { duration: 800 });
    } else if (!follow && turned.current) {
      turned.current = false;
      map.current?.animateCamera({ heading: 0 }, { duration: 300 });
    }
  }, [ready, follow, car?.lat, car?.lng, bearing, top, bottom]);
  const pin = way?.end ? way.from : way?.to;
  const line = way ? [way.me ? place : way.from, way.me ? way.from : way.to].filter((x): x is Place => !!x) : [];

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.mode === 'dark' ? '#161B24' : '#EEF0EC' }]}>
      {open ? (
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={StyleSheet.absoluteFill}
          initialRegion={region(place || HAWASSA, place ? 0.03 : 0.06)}
          onMapReady={() => { nativeDriver.mapIsFine(); setReady(true); }}
          userInterfaceStyle="light" // the base map never follows the phone: our own switch picks the colours
          customMapStyle={p.mode === 'dark' ? DARK_MAP : LIGHT_MAP}
          mapPadding={ready ? { top, bottom, left: 0, right: 0 } : undefined} // before the map is ready this stops the app
          showsUserLocation={mayRead && !pic}
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}
          onPanDrag={onDrag}>
          {ready && pic && car ? (
            <Marker coordinate={point(car)} anchor={{ x: 0.5, y: 0.7 }} tracksViewChanges={!drawn} zIndex={5}>
              <Image source={pic} style={styles.car} resizeMode="contain" onLoad={() => setTimeout(() => setDrawn(true), 500)} />
            </Marker>
          ) : null}
          {ready && road ? <Polyline key="road" coordinates={road.map(point)} strokeColor={p.blue} strokeWidth={7} /> : null}
          {ready && !road && way && line.length === 2 ? <Polyline key="straight" coordinates={line.map(point)} strokeColor={p.blue} strokeWidth={4} lineDashPattern={[12, 8]} /> : null}
          {ready && way && !way.end ? (
            <Marker key={'from' + wayKey} coordinate={point(way.from)} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={!still}>
              <View style={[styles.ring, { borderColor: p.blue }]} />
            </Marker>
          ) : null}
          {ready && pin ? (
            <Marker key={'to' + wayKey} coordinate={point(pin)} anchor={{ x: 0.5, y: 1 }} tracksViewChanges={!still}>
              <Ionicons name="location" size={36} color={p.mode === 'dark' ? p.goldFill : p.navy} />
            </Marker>
          ) : null}
          {ready && !way ? hexes.filter((h) => typeof h.q === 'number' && typeof h.r === 'number').map((h) => {
            const look = hexLook(h.heat);
            return <Polygon key={h.q + ':' + h.r} coordinates={hexCorners(h.q, h.r, size)} fillColor={look.fill} strokeColor={look.line} strokeWidth={look.width} />;
          }) : null}
        </MapView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  car: { width: 64, height: 48 },
  ring: { width: 22, height: 22, borderRadius: 11, borderWidth: 5, backgroundColor: '#FFFFFF' },
});
