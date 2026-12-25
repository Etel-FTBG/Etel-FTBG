import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, TextInput as RNTextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Text, TextInput, translate } from '../i18n';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/fonts';
import { ApiError } from '../api/client';
import { hubSignIn } from '../hub/session';
import { success } from '../utils/haptics';
import { RootStackParamList } from '../navigation/types';

const RESET_PASSWORD_URL = 'https://ethelmarket.com/EtelId/reset-password/';
const JOIN_URL = 'https://ethelmarket.com/EtelId/';
// The one place to sign in. The same EtelID opens every ETEL app, each by the account's own role.
// The first box takes a phone number, an Etel Code (E1616), an EtelID, a FIN or a card number: the server works out which.
export default function SignInCard() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { p } = useTheme();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [needCode, setNeedCode] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [focus, setFocus] = useState<'' | 'id' | 'pw' | 'code'>('');
  const pwRef = useRef<RNTextInput>(null);

  async function submit() {
    if (busy) return;
    if (!identifier.trim() || !password) {
      setError('Enter your Etel-ID and password.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await hubSignIn(identifier.trim(), password, needCode ? code.trim() : undefined);
      success();
    } catch (e) {
      const msg = e instanceof ApiError ? e.message : 'Connection problem. Please try again.';
      if (e instanceof ApiError && /authenticator|2fa|verification code/i.test(msg)) setNeedCode(true);
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  const box = (name: 'id' | 'pw' | 'code') => [styles.box, { backgroundColor: p.surface, borderColor: focus === name ? p.gold : p.border }];
  const icon = (name: 'id' | 'pw' | 'code') => (focus === name ? p.gold : p.textSecondary);
  const label = [styles.label, { color: p.textSecondary }];
  const input = [styles.input, { color: p.text }];

  return (
    <View style={[styles.card, { backgroundColor: p.surface, borderColor: p.border }]}>
      <Text style={[styles.title, { color: p.text }]}>Sign in with Etel-ID</Text>

      <Text style={label}>Phone, Etel Code, Etel-ID, FIN or card number</Text>
      <View style={box('id')}>
        <Ionicons name="person-outline" size={20} color={icon('id')} />
        <TextInput
          style={input}
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="next"
          onFocus={() => setFocus('id')}
          onBlur={() => setFocus('')}
          onSubmitEditing={() => pwRef.current?.focus()}
        />
      </View>

      <Text style={label}>Password</Text>
      <View style={box('pw')}>
        <Ionicons name="lock-closed-outline" size={20} color={icon('pw')} />
        <TextInput
          ref={pwRef}
          style={input}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          onFocus={() => setFocus('pw')}
          onBlur={() => setFocus('')}
          onSubmitEditing={submit}
        />
        <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} style={styles.eye} accessibilityRole="button" accessibilityLabel="Show password">
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={p.textSecondary} />
        </Pressable>
      </View>

      {needCode ? (
        <>
          <Text style={label}>Authenticator code</Text>
          <View style={box('code')}>
            <Ionicons name="keypad-outline" size={20} color={icon('code')} />
            <TextInput
              style={input}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={8}
              onFocus={() => setFocus('code')}
              onBlur={() => setFocus('')}
              onSubmitEditing={submit}
            />
          </View>
        </>
      ) : null}

      {error ? (
        <View style={[styles.errorBox, { borderColor: p.danger }]}>
          <Ionicons name="alert-circle" size={18} color={p.danger} />
          <Text style={[styles.error, { color: p.danger }]}>{error}</Text>
        </View>
      ) : null}

      <Pressable style={styles.forgot} onPress={() => navigation.navigate('WebApp', { appKey: 'id', url: RESET_PASSWORD_URL, title: 'Forgot password?' })}>
        <Text style={[styles.forgotText, { color: p.goldStrong }]}>Forgot password?</Text>
      </Pressable>

      <Pressable
        onPress={submit}
        disabled={busy}
        accessibilityRole="button"
        style={[styles.btn, { backgroundColor: p.goldFill, opacity: busy ? 0.75 : 1 }]}>
        {busy ? <ActivityIndicator color={p.onGold} /> : <Text style={[styles.btnText, { color: p.onGold }]}>Sign in</Text>}
      </Pressable>

      <Pressable
        style={[styles.btn, styles.line, { borderColor: p.border }]}
        accessibilityRole="button"
        onPress={() => navigation.navigate('WebApp', { appKey: 'id', url: JOIN_URL, title: 'Create an Etel-ID' })}>
        <Text style={[styles.btnText, { color: p.text }]}>Create an Etel-ID</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 20, borderWidth: 1, padding: 18, marginBottom: 12, elevation: 3, shadowColor: '#061230', shadowOpacity: 0.1, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } },
  title: { fontSize: 20, lineHeight: 30, fontFamily: font.bold },
  label: { fontSize: 13, lineHeight: 20, marginTop: 12, marginBottom: 6, fontFamily: font.bold },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 50, paddingHorizontal: 14 },
  input: { flex: 1, fontSize: 16, paddingVertical: 10, fontFamily: font.regular },
  eye: { height: 44, justifyContent: 'center' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, padding: 10, marginTop: 12 },
  error: { fontSize: 14, lineHeight: 21, flex: 1, fontFamily: font.regular },
  forgot: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center' },
  forgotText: { fontSize: 14, lineHeight: 21, fontFamily: font.bold },
  btn: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  line: { borderWidth: 1.5, marginTop: 10 },
  btnText: { fontSize: 16, lineHeight: 24, fontFamily: font.bold },
});
