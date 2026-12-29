import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { target: 'es2020', chunkSizeWarningLimit: 1200 },
  test: { include: ['testes/**/*.test.ts', 'testes/**/*.test.tsx'], testTimeout: 180000 },
});
