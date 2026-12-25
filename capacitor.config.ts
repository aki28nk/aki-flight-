import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.aki28nk.vaanam',
  appName: 'Vaanam',
  webDir: 'dist',
  bundledWebRuntime: false,
  backgroundColor: '#000000',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
};

export default config;
