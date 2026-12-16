import { defineConfig } from 'vite';

// Vite 8 bundles with Rolldown: `codeSplitting.groups` replaces Rollup's manualChunks.
export default defineConfig({
  server: { port: 5173, host: true },
  build: {
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } } },
    // ponytail: Three.js alone is ~540 kB minified; that vendor chunk is the floor without tree-shaking to a custom build.
    chunkSizeWarningLimit: 560,
  },
});
