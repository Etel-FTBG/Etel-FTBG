export type RootStackParamList = {
  Hub: undefined;
  WebApp: { appKey: string; url?: string; title?: string }; // url + title: one ETEL page (Forgot password, Privacy ...) instead of the app's first page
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
