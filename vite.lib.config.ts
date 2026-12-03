import { defineConfig } from 'vite';

// Library build: import the engine anywhere without React or the app shell.
export default defineConfig({
  publicDir: false,
  build: {
    target: 'es2022',
    outDir: 'dist-lib',
    lib: {
      entry: 'src/lib/index.ts',
      formats: ['es'],
      fileName: () => 'babel-image-library.mjs',
    },
    sourcemap: true,
    emptyOutDir: true,
  },
});
