import React from 'react';
import { KeyboardAvoidingView, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { Head, styles as parts } from './MoneyParts';

// A page that lies over the map: the title, the content, and (in a trip) SOS, which never leaves the screen.
export interface OverProps {
  top: number;
  hidden: boolean; // a new ride is on the screen: this page waits below it with everything that was typed
}
interface Props extends OverProps {
  title: string;
  sub?: string;
  onBack?: () => void;
  onSos?: () => void;
  onRefresh?: () => void;
  name?: string; // another name = start at the top again
  own?: boolean; // the content scrolls by itself (the chat)
  children: React.ReactNode;
}
export default function Page({ top, hidden, title, sub, onBack, onSos, onRefresh, name, own, children }: Props) {
  const { p } = useTheme();
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: p.bg, paddingTop: top }, hidden && styles.hidden]}>
      <KeyboardAvoidingView behavior="padding" style={parts.flex}>
        <View style={[styles.pad, styles.head]}>
          <View style={parts.flex}><Head title={title} onBack={onBack} /></View>
          {onSos ? <Sos onPress={onSos} /> : null}
        </View>
        {sub ? <Text style={[parts.sub, styles.pad, { color: p.textSecondary }]}>{sub}</Text> : null}
        {own ? children : (
          <ScrollView key={name} style={parts.flex} contentContainerStyle={[styles.pad, styles.body]} keyboardShouldPersistTaps="handled" refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} tintColor={p.gold} /> : undefined}>{children}</ScrollView>
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
function Sos({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="SOS" style={styles.sos}>
      <Ionicons name="shield-outline" size={18} color="#FFFFFF" />
      <Text style={styles.sosT}>SOS</Text>
    </Pressable>
  );
}
// The blue box of the approved picture 10: good to know.
export function Info({ children }: { children: string }) {
  const { p } = useTheme();
  return (
    <View style={[styles.info, { backgroundColor: p.blueBg }]}>
      <Ionicons name="information-circle-outline" size={20} color={p.blueText} />
      <Text style={[parts.sub, parts.flex, { color: p.text }]}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: 'none' },
  pad: { paddingHorizontal: 18 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  body: { paddingBottom: 24, paddingTop: 8, gap: 12 },
  sos: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, backgroundColor: '#C62832', flexDirection: 'row', alignItems: 'center', gap: 6 },
  sosT: { fontSize: 14, lineHeight: 21, fontFamily: font.bold, color: '#FFFFFF' },
  info: { borderRadius: 14, padding: 12, flexDirection: 'row', gap: 10 },
});
