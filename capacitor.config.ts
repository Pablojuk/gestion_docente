import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'ec.gestiondocente.piloto',
  appName: 'Gestión Docente Piloto',
  webDir: 'dist-mobile',
  android: {
    loggingBehavior: 'none',
    webContentsDebuggingEnabled: false,
  },
}

export default config
