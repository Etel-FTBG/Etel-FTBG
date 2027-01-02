export type RootStackParamList = {
  Hub: undefined;
  WebApp: { appKey: string; url?: string; title?: string; skipSetup?: boolean; page?: string }; // url + title: one ETEL page (Forgot password, Privacy ...) instead of the app's first page
  DriverHome: { open?: 'trip' | 'ride'; ride?: number } | undefined; // the native Driver (src/driver); open = go on to the trip or the new ride (ride = its id)
  CourierHome: undefined;
  CourierDelivery: undefined;
  PhoneReady: undefined;
  Login: undefined;
  MainTabs: undefined;
  ActiveRide: { rideId: number };
  Goals: undefined;
  Documents: undefined;
  Wallet: undefined;
  Notifications: undefined;
  Help: undefined;
  Support: undefined | { topic: string }; // topic: a common question from the Help page
  Statement: undefined;
  Devices: undefined;
};

export type TabParamList = {
  Requests: undefined;
  Earnings: undefined;
  Chats: undefined;
  Profile: undefined;
};
