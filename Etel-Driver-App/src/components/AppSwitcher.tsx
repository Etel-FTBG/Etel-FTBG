import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { HubApp } from '../hub/apps';
import { homeApps } from '../hub/home';
import { appTitle } from '../hub/hubContent';
import { useMemberships } from '../hub/memberships';
import { EtelRole } from '../hub/session';
import AppTileIcon from './AppTileIcon';

// The sheet from the grid button of an open app: the other ETEL apps of this account. Mounted only while it is open.
export default function AppSwitcher({ userId, role, current, onPick, onClose }: { userId: number; role: EtelRole; current: string; onPick: (a: HubApp) => void; onClose: () => void }) {
  const { p } = useTheme();
  const { lang } = useLanguage();
  const insets = useSafeAreaInsets();
  const mem = useMemberships(userId, 0);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: p.surface, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={[styles.grab, { backgroundColor: p.border }]} />
          <Text style={[styles.head, { color: p.text }]}>Switch app</Text>
          <ScrollView>
            {homeApps(role, mem).map((a) => {
              const here = a.key === current;
              return (
                <Pressable
                  key={a.key}
                  onPress={() => onPick(a)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: here }}
                  style={[styles.row, { borderColor: here ? p.gold : 'transparent', backgroundColor: here ? p.tint : 'transparent' }]}>
                  <AppTileIcon app={a} size={44} />
                  <Text style={[styles.name, { color: p.text }]}>{appTitle(a, lang)}</Text>
                  {here ? <Ionicons name="checkmark" size={20} color={p.goldStrong} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,18,48,0.6)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '75%', borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingHorizontal: 16, paddingTop: 10 },
  grab: { alignSelf: 'center', width: 44, height: 4, borderRadius: 2, marginBottom: 10 },
  head: { fontSize: 18, lineHeight: 27, marginBottom: 8, fontFamily: font.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, marginBottom: 4 },
  name: { flex: 1, fontSize: 16, lineHeight: 24, fontFamily: font.bold },
});
