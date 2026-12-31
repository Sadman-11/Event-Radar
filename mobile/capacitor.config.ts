/// <reference types="@capacitor/local-notifications" />
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'app.eventradar.mobile',
  appName: 'Event Radar',
  webDir: 'dist',
  backgroundColor: '#E8F2FE',
  plugins: {
    LocalNotifications: {
      // android/app/src/main/res/drawable/ic_stat_event_radar.xml
      smallIcon: 'ic_stat_event_radar',
      iconColor: '#654BFE',
    },
    SystemBars: {
      // The page draws behind the bars and pads itself with env(safe-area-inset-*).
      // index.html must keep viewport-fit=cover for that to work.
      insetsHandling: 'native',
      initialViewportFitValueHint: 'cover',
      // LIGHT means dark icons for a light page. DEFAULT would follow the phone's
      // night mode and put white icons on the pale blue background.
      style: 'LIGHT',
    },
  },
};

export default config;
