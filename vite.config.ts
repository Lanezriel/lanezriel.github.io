import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  base: '/',
  plugins: [svelte()],
  build: {
    target: 'es2022',
    // The lazy Engine chunk is mostly three.js (~580 kB, 150 kB gzipped); it loads after the first paint.
    chunkSizeWarningLimit: 650,
  },
});
