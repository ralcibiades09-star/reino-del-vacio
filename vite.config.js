import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: '.',
  base: './',
  publicDir: 'public',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),
        rpg: resolve(__dirname, 'rpg.html'),
        pelea: resolve(__dirname, 'pelea.html'),
      },
    },
  },
  server: {
    port: 8080,
  },
});
