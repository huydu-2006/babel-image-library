import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is a pure static bundle: no backend, no database, no network calls.
export default defineConfig({
  base: './',
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  preview: { port: 4173, strictPort: true },
  build: {
    target: 'es2022',
    outDir: 'dist',
    sourcemap: false,
  },
});
