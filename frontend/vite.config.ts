import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Smart TVs in the waiting room run old browsers.
    target: 'chrome64',
  },
  server: {
    port: 5173,
  },
});
