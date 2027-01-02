import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useLanguage } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { HubApp } from '../hub/apps';
import { appBadge, appSubtitle, appTitle } from '../hub/hubContent';
import AppTileIcon from './AppTileIcon';

export default function AppsGrid({ apps, onOpen, title = 'Your apps' }: { apps: HubApp[]; onOpen: (a: HubApp) => void; title?: string }) {
  const { p } = useTheme();
  const { lang } = useLanguage();
  if (!apps.length) return null;
  return (
    <>
      <Text style={[styles.head, { color: p.text }]}>{title}</Text>
      <View style={styles.grid}>
        {apps.map((a) => (
          <Pressable
            key={a.key}
            onPress={() => onOpen(a)}
            accessibilityRole="button"
            accessibilityLabel={appTitle(a, lang)}
            style={({ pressed }) => [styles.tile, { backgroundColor: p.surface, borderColor: p.border }, pressed && { transform: [{ scale: 0.97 }] }]}>
            <View style={styles.icon}>
              <AppTileIcon app={a} size={64} />
            </View>
            <Text style={[styles.title, { color: p.text }]}>{appTitle(a, lang)}</Text>
            <Text style={[styles.sub, { color: p.textSecondary }]}>{appSubtitle(a, lang)}</Text>
            {appBadge(a) ? <Text style={[styles.badge, { color: p.goldStrong, backgroundColor: p.tint }]}>{appBadge(a)}</Text> : null}
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  head: { fontSize: 18, lineHeight: 27, marginTop: 4, marginBottom: 10, fontFamily: font.bold },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '48.5%', borderWidth: 1, borderRadius: 18, padding: 14, marginBottom: 10 },
  icon: { alignSelf: 'flex-start', marginBottom: 8 },
  title: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
  sub: { fontSize: 13, lineHeight: 20, fontFamily: font.regular },
  badge: { alignSelf: 'flex-start', fontSize: 13, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, marginTop: 4, overflow: 'hidden', fontFamily: font.bold },
});
