import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // In development the React server forwards API calls to the NestJS backend.
    proxy: { '/api': process.env.API_URL || 'http://127.0.0.1:3000' },
  },
});
