/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// GitHub Pages serwuje aplikację spod /<repo>/, więc wszystkie zasoby (w tym worker pdf.js)
// muszą mieć ten prefiks. Nazwę repo podaje workflow przez zmienną BASE_PATH.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'worker/src/**/*.test.ts'],
  },
});
