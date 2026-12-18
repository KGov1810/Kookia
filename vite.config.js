import { defineConfig } from 'vite';
import { serviceWorkerPlugin } from './build/service-worker-plugin.js';
import { translationEnginePlugin } from './build/translation-engine-plugin.js';

export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 650,
    rolldownOptions: {
      output: {
        codeSplitting: { groups: [{ name: 'firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/ }] }
      }
    }
  },
  plugins: [translationEnginePlugin(), serviceWorkerPlugin()],
  test: {
    environment: 'jsdom',
    pool: 'vmThreads',
    environmentOptions: { jsdom: { url: 'https://exemple.github.io/kookia/' } },
    setupFiles: ['tests/setup.js'],
    include: ['tests/**/*.test.js'],
    testTimeout: 60_000,
    hookTimeout: 30_000
  }
});
