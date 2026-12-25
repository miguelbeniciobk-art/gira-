import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  base: './',
  build: { target: 'es2020', cssTarget: 'chrome80' },
  test: { include: ['tests/**/*.test.ts'] },
});
