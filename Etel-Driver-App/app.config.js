require('dotenv').config();

const base = require('./app.base.json').expo;

// The "production" build is the one for Google Play (PLAY_STORE.md). Play does not allow an app that installs its own updates,
// so that build loses the permission to install apps (src/updates/appUpdate.ts also never offers an APK there).
const play = process.env.EAS_BUILD_PROFILE === 'production';
const blocked = base.android.blockedPermissions.concat(play ? ['android.permission.REQUEST_INSTALL_PACKAGES'] : []);

module.exports = {
  expo: {
    ...base,
    android: {
      ...base.android,
      blockedPermissions: blocked,
      // Firebase file for ride alerts: only when the build gives its path (an Expo or GitHub secret). Never in git.
      ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
      config: {
        googleMaps: {
          apiKey: process.env.GOOGLE_MAPS_API_KEY || '',
        },
      },
    },
    ios: {
      ...base.ios,
      config: {
        googleMapsApiKey: process.env.GOOGLE_MAPS_API_KEY || '',
      },
    },
    extra: {
      ...base.extra,
      etelApiBaseUrl: process.env.ETEL_API_BASE_URL || base.extra.etelApiBaseUrl,
      eas: {
        projectId: '42a8959a-b67c-4a3c-b95c-630c6f5acb36',
      },
    },
    owner: 'etel-ftbg',
  },
};
