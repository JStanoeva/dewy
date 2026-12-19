import type { ExpoConfig } from 'expo/config';
import { AndroidConfig, withStringsXml } from 'expo/config-plugins';

// The photo crop screen's words, because its library has no Bulgarian ones.
const cropWords = {
  en: {
    crop_image_menu_crop: 'Crop',
    ic_rotate_right_24: 'Rotate',
    ic_flip_24: 'Flip',
    ic_flip_24_horizontally: 'Flip horizontally',
    ic_flip_24_vertically: 'Flip vertically',
  },
  bg: {
    crop_image_menu_crop: 'Изрежи',
    ic_rotate_right_24: 'Завърти',
    ic_flip_24: 'Обърни',
    ic_flip_24_horizontally: 'Обърни хоризонтално',
    ic_flip_24_vertically: 'Обърни вертикално',
  },
};

const config: ExpoConfig = {
  name: 'Dewy',
  slug: 'dewy',
  owner: 'torablaze',
  scheme: 'dewy',
  version: '1.4.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  // Android's own dialogs follow the phone's dark mode, and Appearance's System pick needs it.
  userInterfaceStyle: 'automatic',
  android: {
    package: 'com.jstanoeva.dewy',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundColor: '#ffcdb2',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Added by the template and expo-secure-store, but Dewy never draws overlays or asks for biometrics.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.USE_BIOMETRIC',
      'android.permission.USE_FINGERPRINT',
    ],
  },
  locales: { bg: { android: cropWords.bg } },
  plugins: [
    [
      'expo-splash-screen',
      {
        backgroundColor: '#FFF5EF',
        image: './assets/splash-icon.png',
        imageWidth: 240,
        // Android picks this from the phone's dark mode before any app code runs.
        dark: { image: './assets/splash-icon-dark.png', backgroundColor: '#36313D' },
      },
    ],
    ['expo-navigation-bar', { enforceContrast: false, style: 'dark' }],
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        cameraPermission: 'Dewy uses your camera to take photos of your products.',
        photosPermission: 'Dewy lets you choose product photos from your library.',
        // Photos only; false also blocks RECORD_AUDIO in the Android manifest.
        microphonePermission: false,
      },
    ],
    // Android 13 and newer lists these under the phone's own app languages.
    ['expo-localization', { supportedLocales: ['en', 'bg'] }],
    ['expo-notifications', { icon: './assets/notification-icon.png', color: '#6d6875' }],
  ],
  extra: {
    eas: {
      projectId: '6cf056be-4766-4258-83d2-a6fc19cc359d',
    },
  },
};

// Android's release check refuses a translation whose English original isn't in the app itself.
export default withStringsXml(config, (stringsConfig) => {
  const words = Object.entries(cropWords.en).map(([name, value]) =>
    AndroidConfig.Resources.buildResourceItem({ name, value }),
  );
  stringsConfig.modResults = AndroidConfig.Strings.setStringItem(words, stringsConfig.modResults);
  return stringsConfig;
});
