import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text } from '../i18n';
import { font } from '../theme/fonts';
import { useTheme } from '../theme/ThemeContext';
import { RootStackParamList } from '../navigation/types';
import { SITE_ORIGIN } from '../hub/apps';

// Above the sign-in card: Etel-ID first. Anyone creates one; drivers, couriers and shops start on the website's "Join ETEL" page, which
// asks for the Etel-ID and then goes on to the choice of work. Both open as the 'id' app, which gets no app sign-in put into or wiped from it.
const JOIN_URL = 'https://ethelmarket.com/EtelId/';

export default function JoinCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { p } = useTheme();
  const open = (url: string, title: string) => navigation.navigate('WebApp', { appKey: 'id', url, title });
  return (
    <View style={[styles.card, { backgroundColor: p.navy, borderColor: p.goldFill }]}>
      <Text style={[styles.title, { color: p.goldFill }]}>Register now: get your Etel-ID</Text>
      <Text style={styles.body}>Bigger things, gifts and benefits are coming.</Text>
      <Pressable style={[styles.btn, { backgroundColor: p.goldFill }]} accessibilityRole="button" onPress={() => open(JOIN_URL, 'Create an Etel-ID')}>
        <Text style={[styles.btnText, { color: p.onGold }]}>Create an Etel-ID</Text>
      </Pressable>
      <Pressable style={[styles.btn, styles.line, { borderColor: p.goldFill }]} accessibilityRole="button" onPress={() => open(SITE_ORIGIN + '/delivery/apply.html?source=app', 'Work with ETEL')}>
        <Text style={styles.lineText}>Driver, Courier or Business: register</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 18, marginBottom: 12, elevation: 3 },
  title: { fontSize: 20, lineHeight: 30, fontFamily: font.bold },
  body: { color: '#FFFFFF', fontSize: 15, lineHeight: 23, marginTop: 4, marginBottom: 14, fontFamily: font.regular },
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  btnText: { fontSize: 16, lineHeight: 24, textAlign: 'center', fontFamily: font.bold },
  line: { borderWidth: 1.5, marginTop: 10 },
  lineText: { color: '#FFE08A', fontSize: 15, lineHeight: 23, textAlign: 'center', fontFamily: font.bold },
});
