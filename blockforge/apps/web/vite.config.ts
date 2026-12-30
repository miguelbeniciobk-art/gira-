import { defineConfig, loadEnv } from 'vite';
import { blockforgeServer } from './server/plugin.ts';
import { singleFile } from './server/single-file.ts';

export default defineConfig(({ mode }) => {
  // Chaves ficam só no processo do servidor; nada disso vai para o navegador.
  const env = loadEnv(mode, import.meta.dirname, '');
  for (const k of ['ANTHROPIC_API_KEY', 'BLOCKFORGE_AI_MODEL', 'BLOCKFORGE_PYTHON', 'BLOCKFORGE_REMOTE_PORT']) if (env[k] && !process.env[k]) process.env[k] = env[k];
  const standalone = mode === 'standalone';
  return {
    plugins: standalone ? [singleFile('blockforge-studio.html')] : [blockforgeServer()],
    publicDir: standalone ? false as const : 'public',
    server: { host: 'localhost', port: 5173 },
    preview: { host: 'localhost', port: 4173 },
    worker: { format: 'iife' as const },
    build: { target: 'es2022', chunkSizeWarningLimit: 900, ...(standalone ? { outDir: 'dist-standalone', modulePreload: false as const, rolldownOptions: { output: { codeSplitting: false } } } : {}) },
    test: { include: ['test/**/*.test.ts'] },
  };
});
