import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  plugins: [react(), tailwindcss(), {
    name: 'tripmate-public-files',
    apply: 'build',
    async generateBundle() {
      const base = new URL('./public/', import.meta.url);
      const assets = await readdir(base, { recursive: true, withFileTypes: true });
      for (const entry of assets) {
        if (!entry.isFile()) continue;
        const fileName = relative(fileURLToPath(base), join(entry.parentPath, entry.name)).split(sep).join('/');
        if (!/^(?:assets\/(?:brand|catalog|fonts|routes)\/|(?:data-deletion|privacy)\.(?:html|css|js)$)/.test(fileName)) continue;
        this.emitFile({ type: 'asset', fileName, source: await readFile(new URL(fileName, base)) });
      }
    },
  }],
  // Keep the SDK cache independent of route and shell changes.
  build: {
    copyPublicDir: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            // Firestore alone imports WebChannel and re2js. Keep them out of
            // the eager Auth chunk on routes that don't subscribe to signals.
            { name: 'firestore', test: /[\\/]node_modules[\\/](?:@firebase[\\/](?:firestore|webchannel-wrapper)|re2js)[\\/]/, includeDependenciesRecursively: false },
            { name: 'firebase', test: /[\\/]node_modules[\\/]@firebase[\\/]/ },
            // Avoid a request per tiny icon shared across route boundaries.
            { name: 'icons', test: /[\\/]lucide-react[\\/].*[\\/]icons[\\/]/, minShareCount: 2 },
            // Shared save/heart state belongs to the media chunk. Pulling it from PostCard
            // creates a static cycle from the app entry through the lazy post route.
            { name: 'media', test: /[\\/](PrivatePhoto|visiblePhoto|useNearTile|useSharedAction|SaveButton|media)\.tsx?$/, includeDependenciesRecursively: false },
          ],
        },
      },
    },
  },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { proxy: { '/v1': 'http://127.0.0.1:8787' } },
});
