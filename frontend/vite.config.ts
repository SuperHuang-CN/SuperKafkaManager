import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_PUBLIC_BASE || '/',
  plugins: [react()],
  server: {
    port: 4041,
    proxy: {
      '/api': {
        target: 'http://localhost:4040',
        changeOrigin: true
      }
    }
  }
});
