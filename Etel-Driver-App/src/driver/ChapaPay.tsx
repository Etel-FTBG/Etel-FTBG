import React, { useRef } from 'react';
import { ActivityIndicator, Linking, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useTheme } from '../theme/ThemeContext';
import { navDecision } from '../hub/webGuard';
import { chapaBack } from './moneyLogic';
import { Head } from './MoneyParts';

// The payment page of Chapa inside the app. It gets no sign-in. When it comes back to ETEL it closes, so the web Driver page never runs here.
export default function ChapaPay({ url, onDone }: { url: string; onDone: () => void }) {
  const { p } = useTheme();
  const closed = useRef(false);
  const close = () => {
    if (closed.current) return;
    closed.current = true;
    onDone();
  };
  const back = (at: string) => {
    if (!chapaBack(at)) return false;
    close();
    return true;
  };
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.head}><Head title="Pay with Chapa" onBack={close} /></View>
      <WebView
        source={{ uri: url }}
        style={{ backgroundColor: p.bg }}
        onShouldStartLoadWithRequest={(r: { url: string; isTopFrame?: boolean }) => {
          const top = r.isTopFrame !== false;
          if (top && back(r.url)) return false;
          const d = navDecision(r.url, top);
          if (d === 'external') Linking.openURL(r.url).catch(() => {});
          return d === 'load';
        }}
        onNavigationStateChange={(s: { url: string }) => { back(s.url); }}
        startInLoadingState
        renderLoading={() => <ActivityIndicator color={p.gold} size="large" style={StyleSheet.absoluteFill} />}
        javaScriptEnabled
        domStorageEnabled
        setSupportMultipleWindows={false}
        originWhitelist={['https://*']}
      />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, head: { paddingHorizontal: 18 } });
