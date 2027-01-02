import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts, Syne_700Bold, Syne_800ExtraBold } from '@expo-google-fonts/syne';
import { JetBrainsMono_700Bold, JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { CormorantGaramond_600SemiBold } from '@expo-google-fonts/cormorant-garamond';
import { Outfit_400Regular } from '@expo-google-fonts/outfit/400Regular';
import { Outfit_700Bold } from '@expo-google-fonts/outfit/700Bold';
import { NotoSansEthiopic_400Regular } from '@expo-google-fonts/noto-sans-ethiopic/400Regular';
import { NotoSansEthiopic_700Bold } from '@expo-google-fonts/noto-sans-ethiopic/700Bold';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { NightModeProvider } from './src/context/NightModeContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { LanguageProvider } from './src/i18n';
import LoginScreen from './src/screens/LoginScreen';
import BottomTabs from './src/navigation/BottomTabs';
import ActiveRideScreen from './src/screens/ActiveRideScreen';
import GoalsScreen from './src/screens/GoalsScreen';
import DocumentsScreen from './src/screens/DocumentsScreen';
import WalletScreen from './src/screens/WalletScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import HelpScreen from './src/screens/HelpScreen';
import SupportScreen from './src/screens/SupportScreen';
import StatementScreen from './src/screens/StatementScreen';
import DevicesScreen from './src/screens/DevicesScreen';
import HubScreen from './src/screens/HubScreen';
import WebAppScreen from './src/screens/WebAppScreen';
import DriverHomeScreen from './src/screens/DriverHomeScreen';
import CourierHomeScreen from './src/screens/CourierHomeScreen';
import CourierDeliveryScreen from './src/screens/CourierDeliveryScreen';
import PhoneReadyScreen from './src/screens/PhoneReadyScreen';
import { navRef } from './src/navigation/navRef';
import { listenForAlertTaps } from './src/notifications/alertTap';
import { openDriverRide, useDriverResume } from './src/driver/openDriver';
import BackgroundBadge from './src/online/BackgroundBadge';
import IntroSplash, { useSplashOn } from './src/components/IntroSplash';
import WebHost from './src/components/WebHost';
import UpdateBanner from './src/components/UpdateBanner';
import { useSession } from './src/hub/session';
import { RootStackParamList } from './src/navigation/types';
import { DARK } from './src/theme/palette';
import ErrorBoundary from './src/components/ErrorBoundary';
import OfflineBanner from './src/components/OfflineBanner';
import AppLockGate from './src/security/AppLockGate';
import PermissionGate from './src/permissions/PermissionGate';
import StatusGate from './src/status/StatusGate';
import { loadLowData } from './src/data/lowData';
import { loadCalendar } from './src/calendar/calendarSetting';
import { loadPageSize } from './src/hub/pageSize';
import { installCrashReporting } from './src/crash/crashReport';
import './src/location/backgroundLocationTask'; // registers the TaskManager task

installCrashReporting();   // errors and unhandled promises are reported to Admin > System health

const Stack = createNativeStackNavigator<RootStackParamList>();

function ThemedStatusBar() {
  const { mode } = useTheme();
  const splash = useSplashOn(); // the splash is navy in both modes
  return <StatusBar style={splash || mode === 'dark' ? 'light' : 'dark'} />;
}

function RootNavigator() {
  const { user, loading } = useAuth();
  const session = useSession();
  const [navReady, setNavReady] = React.useState(false);
  const signedIn = !!session;
  React.useEffect(() => {
    if (!navReady || !signedIn) return;
    return listenForAlertTaps(openDriverRide);
  }, [navReady, signedIn]);
  useDriverResume(navReady && signedIn);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: DARK.navy, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={DARK.goldFill} size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer
      ref={navRef}
      onReady={() => setNavReady(true)}>
      <Stack.Navigator initialRouteName="Hub" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Hub" component={HubScreen} />
        <Stack.Screen name="WebApp" component={WebAppScreen} options={{ animation: 'fade_from_bottom' }} />
        {/* Help opens before signing in too. */}
        <Stack.Screen name="Help" component={HelpScreen} />
        {/* For every signed-in account, right after the sign-in on the home screen. */}
        {session ? (
          <>
            <Stack.Screen name="DriverHome" component={DriverHomeScreen} />
            <Stack.Screen name="CourierHome" component={CourierHomeScreen} />
            <Stack.Screen name="CourierDelivery" component={CourierDeliveryScreen} />
            <Stack.Screen name="PhoneReady" component={PhoneReadyScreen} />
            <Stack.Screen name="Devices" component={DevicesScreen} />
            <Stack.Screen name="Support" component={SupportScreen} />
          </>
        ) : null}
        {/* The old driver screens (no button opens them). */}
        {user ? (
          <>
            <Stack.Screen name="MainTabs" component={BottomTabs} />
            <Stack.Screen name="ActiveRide" component={ActiveRideScreen} />
            <Stack.Screen name="Goals" component={GoalsScreen} />
            <Stack.Screen name="Documents" component={DocumentsScreen} />
            <Stack.Screen name="Wallet" component={WalletScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="Statement" component={StatementScreen} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} />
        )}
      </Stack.Navigator>
      <WebHost />
      <ThemedStatusBar />
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    Syne_800ExtraBold,
    JetBrainsMono_700Bold,
    JetBrainsMono_500Medium,
    CormorantGaramond_600SemiBold,
    Outfit_400Regular,
    Outfit_700Bold,
    NotoSansEthiopic_400Regular,
    NotoSansEthiopic_700Bold,
  });
  React.useEffect(() => {
    loadLowData();   // the "Save mobile data" switch
    loadCalendar();  // Gregorian or Ethiopian dates
    loadPageSize();  // how much of a web page fits across the phone
  }, []);

  if (!fontsLoaded) {
    return (
      <View style={{ flex: 1, backgroundColor: DARK.navy, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={DARK.goldFill} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaProvider>
    <LanguageProvider>
    <ErrorBoundary>
      <AuthProvider>
        <NightModeProvider>
          <ThemeProvider>
            <StatusGate>
              <PermissionGate>
                <AppLockGate>
                  <RootNavigator />
                </AppLockGate>
              </PermissionGate>
            </StatusGate>
            <OfflineBanner />
            <BackgroundBadge />
            <UpdateBanner />
            <IntroSplash />
          </ThemeProvider>
        </NightModeProvider>
      </AuthProvider>
    </ErrorBoundary>
    </LanguageProvider>
    </SafeAreaProvider>
  );
}
