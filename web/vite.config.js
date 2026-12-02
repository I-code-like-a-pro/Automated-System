import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The shared browser modules (local database, verifier, skills) stay in ../public so both frontends use one copy.
export default defineConfig({
  plugins: [react()],
  publicDir: '../public',
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
