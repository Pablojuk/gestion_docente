import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

export default defineConfig({
  root: 'mobile',
  base: './',
  envDir: false,
  plugins: [{
    name: 'gestion-docente-native-document-reader',
    enforce: 'pre',
    resolveId(source, importer) {
      if (!importer || !source.startsWith('.') || !/(?:^|\/)supabase(?:\.ts)?$/.test(source)) return
      const target = resolve(dirname(importer), source)
      const web = fileURLToPath(new URL('./src/lib/supabase', import.meta.url))
      if (target === web || target === web + '.ts') return fileURLToPath(new URL('./mobile/src/documentClient.ts', import.meta.url))
    },
  }, react()],
  build: {
    target: ['chrome89', 'safari15'],
    outDir: '../dist-mobile',
    emptyOutDir: true,
  },
})
