import type { CapacitorConfig } from '@capacitor/cli'

const serverUrl = process.env.CAPACITOR_SERVER_URL ?? 'http://10.0.2.2:3000'
const isHttp = serverUrl.startsWith('http://')

const config: CapacitorConfig = {
  appId: 'com.parthpethia.splitparth',
  appName: 'Split Parth',
  webDir: 'mobile-web',
  server: {
    url: serverUrl,
    cleartext: isHttp,
    androidScheme: isHttp ? 'http' : 'https',
    errorPath: '/offline.html',
  },
  android: {
    allowMixedContent: isHttp,
    backgroundColor: '#047857',
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      backgroundColor: '#047857',
      showSpinner: false,
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#047857',
    },
  },
}

export default config
