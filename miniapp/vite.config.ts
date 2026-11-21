import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './',
  server: {
    port: 5173,
    host: true,
    proxy: {
      // dev: API-запросы идут на backend (server/, порт 8787)
      '/api': 'http://localhost:8787',
    },
  },
});
