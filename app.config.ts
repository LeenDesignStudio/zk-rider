import type { ExpoConfig } from 'expo/config';

const brand = '#00803A';

const config: ExpoConfig = {
  name: 'ZK Rider',
  slug: 'zk-rider',
  scheme: 'zkrider',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  ios: {
    bundleIdentifier: 'pk.zkpremier.rider',
    infoPlist: {
      NSCameraUsageDescription: 'ZK Rider uses the camera to take a proof-of-delivery photo.',
      NSLocationWhenInUseUsageDescription:
        'ZK Rider collects location during a shift so dispatch can see the route. Location stops when the shift ends.',
    },
  },
  android: {
    package: 'pk.zkpremier.rider',
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
      backgroundColor: brand,
    },
    permissions: [
      'ACCESS_COARSE_LOCATION',
      'ACCESS_FINE_LOCATION',
      'CAMERA',
      'FOREGROUND_SERVICE',
      'FOREGROUND_SERVICE_LOCATION',
    ],
  },
  plugins: [
    'expo-router',
    'expo-secure-store',
    'expo-sqlite',
    'expo-status-bar',
    [
      'expo-splash-screen',
      {
        backgroundColor: brand,
        image: './assets/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
      },
    ],
    [
      'expo-location',
      {
        locationWhenInUsePermission:
          'ZK Rider collects location during a shift so dispatch can see the route. Location stops when the shift ends.',
        isAndroidForegroundServiceEnabled: true,
      },
    ],
  ],
  experiments: { typedRoutes: false },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'https://crm.zkpremier.com/backend',
    eas: {
      projectId: 'e03c8615-56bd-45c7-8cd1-062ca491e2e2',
    },
  },
};

export default config;
