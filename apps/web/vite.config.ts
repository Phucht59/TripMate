import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Keep the SDK cache independent of route and shell changes.
  build: {
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'firebase', test: /[\\/]node_modules[\\/]@firebase[\\/]/ }] } },
    },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/v1': 'http://127.0.0.1:8787' } },
});
