import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/auth': 'http://localhost:3000',
      '/editions': 'http://localhost:3000',
      '/votes': 'http://localhost:3000',
      '/admin': 'http://localhost:3000',
    },
  },
});
