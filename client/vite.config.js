import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // Dev-only convenience so the SPA can call relative /api URLs.
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
  test: {
    environment: 'jsdom',
    environmentOptions: {
      // localStorage is unavailable on jsdom's default opaque origin.
      jsdom: { url: 'http://localhost:3000/' },
    },
    globals: true,
    css: false,
    setupFiles: './src/test/setup.js',
  },
});
