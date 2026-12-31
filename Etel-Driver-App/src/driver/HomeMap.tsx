import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import { useTheme } from '../theme/ThemeContext';
import { Hex, hexCorners, hexLook } from './homeLogic';
import { nativeDriver } from './nativeDriver';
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

export interface MapTarget { at: Place; n: number } // n changes for each tap, so the same place can be shown again

// The phone map with the driver's own blue dot and the busy cells in gold. See the map guard in homeLogic.ts.
export default function HomeMap({ place, mayRead, hexes, size, top, bottom, target }: { place: Place | null; mayRead: boolean; hexes: Hex[]; size: number; top: number; bottom: number; target: MapTarget | null }) {
  const { p } = useTheme();
  const map = useRef<MapView>(null);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const centred = useRef(false);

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

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.mode === 'dark' ? '#161B24' : '#EEF0EC' }]}>
      {open ? (
        <MapView
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={StyleSheet.absoluteFill}
          initialRegion={region(place || HAWASSA, place ? 0.03 : 0.06)}
          onMapReady={() => { nativeDriver.mapIsFine(); setReady(true); }}
          customMapStyle={p.mode === 'dark' ? DARK_MAP : LIGHT_MAP}
          mapPadding={{ top, bottom, left: 0, right: 0 }}
          showsUserLocation={mayRead}
          showsMyLocationButton={false}
          showsCompass={false}
          toolbarEnabled={false}
          rotateEnabled={false}
          pitchEnabled={false}>
          {ready ? hexes.filter((h) => typeof h.q === 'number' && typeof h.r === 'number').map((h) => {
            const look = hexLook(h.heat);
            return <Polygon key={h.q + ':' + h.r} coordinates={hexCorners(h.q, h.r, size)} fillColor={look.fill} strokeColor={look.line} strokeWidth={look.width} />;
          }) : null}
        </MapView>
      ) : null}
    </View>
  );
}
