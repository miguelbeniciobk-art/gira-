import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const target = `http://127.0.0.1:${loadEnv(mode, '..', 'PORT').PORT || 3030}`;
  return {
    plugins: [react()],
    // O navegador embutido do OBS costuma estar várias versões atrás do Chrome.
    build: { target: 'chrome100' },
    server: {
      port: 5173,
      proxy: { '/api': target, '/sounds': target, '/socket.io': { target, ws: true } },
    },
  };
});
