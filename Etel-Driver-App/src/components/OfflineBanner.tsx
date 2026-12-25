import React, { useEffect, useState } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../i18n';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { isOnline, subscribeConnectivity } from '../net/connectivity';

export default function OfflineBanner() {
  const insets = useSafeAreaInsets();
  const { p } = useTheme();
  const [online, setOnline] = useState(isOnline());

  useEffect(() => subscribeConnectivity(setOnline), []);

  if (online) return null;
  return (
    <View
      style={[styles.banner, { paddingTop: Math.max(insets.top, 24) + 4, backgroundColor: p.tint, borderBottomColor: p.gold }]}
      pointerEvents="none">
      <Ionicons name="cloud-offline-outline" size={18} color={p.goldStrong} />
      <Text style={[styles.text, { color: p.text }]}>No connection — retrying</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
  },
  text: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
});
