import { isLowData } from '../data/lowData';
import { adminSeed, seedJs } from '../hub/adminOpen';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, PixelRatio, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView as RNWebView, WebViewMessageEvent } from 'react-native-webview';
import { HUB_APPS, SITE_ORIGIN } from '../hub/apps';
import { addEtelHost, hostOf, navDecision, onlyOnEtel, trustMessageFrom } from '../hub/webGuard';

addEtelHost(hostOf(SITE_ORIGIN + '/'));
import { BRIDGE_JS, FIT_JS, pageScaleJs, prefsJs } from '../hub/webBridge';
import { PAGE_SCALE, usePageSize } from '../hub/pageSize';
import { getSession, idViewSessionJs, sessionJs, subscribeSession } from '../hub/session';
import { patchPage, primaryAppFor, registerHandle, resetHost, hostReload, hostRun, useWebHost, warmApp, knownApp } from '../hub/webHost';
import BrandLoader from './BrandLoader';
import { Alert, Text } from '../i18n';
import { colors } from '../theme/colors';
import { etelIdSource } from '../hub/etelIdSignIn';
import { useTheme } from '../theme/ThemeContext';
import { useLanguage } from '../i18n';
import { setToken } from '../api/client';
import { setOnlineState } from '../online/onlineState';
import { followCompany, getCompanyState, markCompanyOnline } from '../hub/companies';
import { appGps, ensureTracking, flushSavedPoints, runningTrip, setTripFromPage, startDriverLocationTracking, stopDriverLocationTracking } from '../location/backgroundLocationTask';
import { nativeDriver } from '../driver/nativeDriver';
import { registerForPushNotifications } from '../notifications/registerPush';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const WebView = RNWebView as unknown as React.ComponentType<any>;
type WebHandle = { goBack(): void; reload(): void; injectJavaScript(js: string): void };
// Text in a web page follows the phone's font-size setting, the same as the page does in Chrome and in the Courier/Driver TWA (it was pinned at 100%, so
// on a phone set to a smaller font the app drew everything bigger than the TWA, and the Courier top bar no longer fitted). Kept between 85% and 130%.
const TEXT_ZOOM = Math.max(85, Math.min(130, Math.round(PixelRatio.getFontScale() * 100)));

// The web Driver page and the app agree here on who sends the position (hub/webBridge.ts, location/appGps.ts). True = handled.
let notSent = 0; // points still on the phone when End trip went to the server
function onDriverMessage(msg: { type?: string; id?: number; ride_id?: number }): boolean {
  const reply = (r: unknown) => hostRun('driver', `window.__etelApp&&window.__etelApp(${Number(msg.id) || 0},${JSON.stringify(r)});`);
  if (msg.type === 'gps') {
    const asked = Number(msg.ride_id) || 0;
    // With two trips at once the page knows which one is on its screen.
    runningTrip().then((r) => { if (r > 0 && asked > 0 && r !== asked) return setTripFromPage(asked); }).catch(() => {});
    const r = appGps.pageAsks(asked);
    reply(r);
    if (!r.on && appGps.isOn()) ensureTracking(nativeDriver.isOn());
  } else if (msg.type === 'page-sent') appGps.pageSent();
  else if (msg.type === 'wait') appGps.forgetAnswer();
  else if (msg.type === 'trip') setTripFromPage(Number(msg.ride_id) || 0).catch(() => {});
  else if (msg.type === 'flush') {
    flushSavedPoints(4500)
      .then((r) => { notSent = r.left; reply(r); })
      .catch(() => reply(null));
  } else if (msg.type === 'ended') {
    if (notSent > 0) Alert.alert('Some GPS points were not sent', 'The internet is weak. The kilometres of this trip can be a little too low.');
    notSent = 0;
  } else return false;
  return true;
}

async function onBridgeMessage(e: WebViewMessageEvent, appKey: string) {
  // Only ETEL's own pages may give the app a sign-in or switch background location on.
  if (!trustMessageFrom(e.nativeEvent.url)) return;
  let msg: { type?: string; token?: string; id?: number; ride_id?: number; on?: boolean } = {};
  try {
    msg = JSON.parse(e.nativeEvent.data);
  } catch {
    return;
  }
  if (appKey === 'driver' && onDriverMessage(msg)) return;
  try {
    if (msg.type === 'token' && msg.token) {
      // Same login as the web app: lets the background location and push notifications run for this user.
      await setToken(msg.token);
      registerForPushNotifications().catch(() => {});
    } else if (appKey === 'courier' && msg.type === 'courier') {
      if (!!msg.on !== getCompanyState().online.delivery) await followCompany('delivery', !!msg.on);
    } else if (msg.type === 'online') {
      await startDriverLocationTracking(nativeDriver.isOn());
      markCompanyOnline('ride', true);
      setOnlineState(true);
    } else if (msg.type === 'offline') {
      await stopDriverLocationTracking();
      markCompanyOnline('ride', false);
      setOnlineState(false);
    }
  } catch {
    // Permission refused or no real build: the web app still works while it is open.
  }
}

function Page({ appKey, url, active, top, bottom, loading, failed }: { appKey: string; url: string; active: boolean; top: number; bottom: number; loading: boolean; failed: boolean }) {
  const app = HUB_APPS.find((a) => a.key === appKey);
  const web = useRef<WebHandle>(null);
  const activeRef = useRef(active);
  activeRef.current = active;
  const { p } = useTheme();
  const { lang } = useLanguage();
  const pageSize = usePageSize();
  // The Etel-ID tile signs in by itself: first a one-time code, then the page opens it. `null` while asking.
  const signIn = appKey === 'id' && !url;
  const [source, setSource] = useState<{ uri: string; method?: 'POST'; body?: string } | null>(null);
  useEffect(() => {
    if (!signIn) return;
    let live = true;
    etelIdSource(getSession()?.ssoToken).then((s) => live && setSource(s || { uri: app ? app.url : '' }));
    return () => {
      live = false;
    };
  }, [signIn]);
  const ready = !signIn || !!source;
  useEffect(() => {
    registerHandle(appKey, web.current);
    return () => registerHandle(appKey, null);
  }, [appKey, ready]);
  // The owner's switch can change while the page is open.
  useEffect(() => (appKey === 'driver' ? appGps.subscribe((on) => hostRun('driver', `window.ETEL_APP_GPS=${on};`)) : undefined), [appKey]);
  if (!app) return null;
  // Hidden pages keep their full size (so they lay out and load normally) but are invisible and ignore touches.
  return (
    <View style={[styles.page, active ? { top, bottom } : styles.hidden]} pointerEvents={active ? 'auto' : 'none'}>
      {ready ? (
      <WebView
        ref={web}
        source={signIn && source ? source : { uri: url || app.url }}
        style={[styles.web, { backgroundColor: p.bg }]}
        // The sign-in, settings and the message bridge are added only on ETEL's own site (onlyOnEtel checks inside the page).
        injectedJavaScriptBeforeContentLoaded={pageScaleJs(PAGE_SCALE[pageSize]) + onlyOnEtel((app.syncPrefs ? sessionJs(getSession()) + (appKey === 'admin' ? seedJs(adminSeed()) : '') + prefsJs(lang, p.mode) : appKey === 'id' ? idViewSessionJs(getSession()) : '') + (isLowData() ? 'window.ETEL_LOW_DATA=true;' : '') + (appKey === 'driver' && appGps.isOn() ? 'window.ETEL_APP_GPS=true;' : '') + BRIDGE_JS)}
        injectedJavaScript={FIT_JS}
        onMessage={(e: WebViewMessageEvent) => onBridgeMessage(e, appKey)}
        onNavigationStateChange={(s: { canGoBack: boolean }) => patchPage(appKey, { canGoBack: s.canGoBack })}
        onLoadEnd={() => patchPage(appKey, { loading: false })}
        onError={() => patchPage(appKey, { failed: true, loading: false })}
        onHttpError={(ev: { nativeEvent: { statusCode: number } }) => {
          if (ev.nativeEvent.statusCode >= 500) patchPage(appKey, { failed: true, loading: false });
        }}
        onShouldStartLoadWithRequest={(req: { url: string; isTopFrame?: boolean }) => {
          // ETEL pages and the payment pages stay inside the app; any other website opens in the phone's browser,
          // where it cannot see the person's sign-in. Phone, mail, maps and Telegram links open their own apps.
          // Only the page on screen may do that: a page loading hidden in the background never opens anything by itself.
          const d = navDecision(req.url, req.isTopFrame !== false);
          if (d === 'external' && activeRef.current) Linking.openURL(req.url).catch(() => {});
          return d === 'load';
        }}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsInlineMediaPlayback
        // The licence, ID and selfie photos open the camera / file picker from inside the page.
        allowFileAccess
        // Camera for ETEL pages; any other page has to ask the person first.
        mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
        mediaPlaybackRequiresUserAction={false}
        setSupportMultipleWindows={false}
        // Pull-to-refresh is off: it fought the map and the scrolling sheets, and could reload a page in the middle of a trip. The bar has Reload.
        pullToRefreshEnabled={false}
        // MUST be true: on Android react-native-webview turns this into WebSettings.useWideViewPort. With false the WebView IGNORES the page's viewport meta and always
        // lays the page out at the phone's own width (about 360 px), so the "Page size" choice (and any width=... in a page) did nothing. Every ETEL page has a viewport meta.
        scalesPageToFit
        setBuiltInZoomControls={false}
        setDisplayZoomControls={false}
        automaticallyAdjustContentInsets={false}
        contentInsetAdjustmentBehavior="never"
        nestedScrollEnabled
        forceDarkOn={false}
        onRenderProcessGone={() => web.current?.reload()}
        cacheEnabled
        cacheMode="LOAD_DEFAULT"
        androidLayerType="hardware"
        overScrollMode="never"
        textZoom={TEXT_ZOOM}
        startInLoadingState={false}
        originWhitelist={['https://*', 'http://localhost*']}
      />
      ) : null}
      {active && failed ? (
        <View style={[styles.cover, styles.center, { backgroundColor: p.bg }]}>
          <Text style={[styles.msg, { color: p.textSecondary }]}>Could not load. Check your connection.</Text>
          <Pressable style={styles.retry} onPress={() => hostReload(appKey)}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {active && loading && !failed ? (
        <View style={[styles.cover, styles.center]} pointerEvents="none">
          <BrandLoader />
        </View>
      ) : null}
    </View>
  );
}

// Mounted once above the navigator. Keeps the opened web apps alive and loads the account's main app in the background after sign-in.
export default function WebHost() {
  const h = useWebHost();
  const insets = useSafeAreaInsets();
  const { p } = useTheme();
  const { lang } = useLanguage();
  const lastUser = useRef<string>('');

  const onSession = useCallback(() => {
    const s = getSession();
    const id = s ? s.id + ':' + s.token : '';
    if (id === lastUser.current) return;
    lastUser.current = id;
    resetHost();
    const key = primaryAppFor(s?.role);
    // With the native Driver on, the web Driver page is not loaded in the background: it opens only for a tab that is not native yet.
    if (key && knownApp(key)) setTimeout(() => { if (key !== 'driver' || !nativeDriver.isOn()) warmApp(key); }, 1500);
  }, []);

  useEffect(() => {
    onSession();
    return subscribeSession(onSession);
  }, [onSession]);

  if (!h.opened.length) return null;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      {h.opened.map((k) => (
        // A new account, language or theme needs a fresh page (the login and preferences are injected as it loads).
        <Page key={k + '|' + lastUser.current + '|' + lang + '|' + p.mode + '|' + (h.urls[k] || '')} appKey={k} url={h.urls[k] || ''} active={h.active === k} top={h.top} bottom={insets.bottom} loading={h.pages[k]?.loading ?? true} failed={h.pages[k]?.failed ?? false} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { position: 'absolute', left: 0, right: 0 },
  hidden: { top: 0, bottom: 0, opacity: 0 },
  web: { flex: 1 },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { marginBottom: 16, textAlign: 'center' },
  retry: { borderWidth: 1, borderColor: colors.gold, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 22 },
  retryText: { color: colors.gold, fontWeight: '700' },
});
