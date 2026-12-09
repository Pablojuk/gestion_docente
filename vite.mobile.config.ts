import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  root: 'mobile',
  base: './',
  envDir: false,
  plugins: [react()],
  build: {
    target: ['chrome89', 'safari15'],
    outDir: '../dist-mobile',
    emptyOutDir: true,
  },
})
