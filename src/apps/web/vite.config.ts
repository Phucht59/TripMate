import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const entry = (name:string) => fileURLToPath(new URL(name,import.meta.url));
const roadRelease=(mode:string)=>mode==='production' && process.env.VITE_TRIPMATE_DISC==='smart' &&
  process.env.VITE_FIREBASE_PROJECT_ID==='tripmate-518b6' && !process.env.VITE_FIREBASE_AUTH_EMULATOR_URL;
export default defineConfig(({mode})=>({

  worker: { format: 'es' },
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  plugins: [react(), tailwindcss(), {
    // Hosted builds share this code with the existing language hint.
    // Run it before paint in the local preview without changing CSP.
    name: 'tripmate-preview-palette',
    transformIndexHtml(html, context) {
      if (mode === 'production' || !context.filename.endsWith('index.html')) return;
      return html.replace('<head>', '<head><script async blocking="render" src="/theme-start.js"></script>');
    },
    async generateBundle() {
      if (mode === 'production') return;
      this.emitFile({type:'asset',fileName:'theme-start.js',source:await readFile(entry('./theme-start.js'),'utf8')});
    },
  }, {
    name: 'tripmate-road-shell',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      if(mode!=='device-review' && !roadRelease(mode))return;
      // Hosting serves clean URLs. The worker scope and cache must match the
      // URL reached after navigation, never the HTML redirect response.
      const shell=new Set([roadRelease(mode)?'/road':'/road.html']);
      const walk=(path:string)=>{
        if(shell.has('/'+path))return;
        const item=bundle[path];
        if(!item || item.type!=='chunk')throw Error('Incomplete offline entry');
        shell.add('/'+path);
        for(const file of item.viteMetadata?.importedCss??[])shell.add('/'+file);
        item.imports.forEach(walk);
      };
      const road=Object.values(bundle).find(item=>item.type==='chunk' && item.isEntry && item.name==='road');
      if(!road)throw Error('Missing road entry');
      walk(road.fileName);
      for(const path of Object.keys(bundle))if(/^assets\/english-[^/]+\.js$/.test(path))walk(path);
      const assets=JSON.stringify([...shell].sort());
      const worker=await readFile(entry('./road-worker.js'),'utf8');
      const html=await readFile(entry('./road.html'),'utf8');
      const version=createHash('sha256').update(worker+html+assets).digest('hex').slice(0,16);
      this.emitFile({type:'asset',fileName:'road-worker.js',source:worker.replace('__ROAD_SHELL__',assets).replace('__ROAD_VERSION__',JSON.stringify(version))});
    },
  }, {
    name: 'tripmate-public-files',
    apply: 'build',
    async generateBundle() {
      const base = new URL('./public/', import.meta.url);
      const assets = await readdir(base, { recursive: true, withFileTypes: true });
      for (const entry of assets) {
        if (!entry.isFile()) continue;
        const fileName = relative(fileURLToPath(base), join(entry.parentPath, entry.name)).split(sep).join('/');
        if (fileName !== 'licenses/refract-ui.txt' &&
          !/^(?:assets\/(?:brand|catalog|fonts|pins|routes)\/|(?:data-deletion|privacy)\.(?:html|css|js)$)/.test(fileName)) continue;
        this.emitFile({ type: 'asset', fileName, source: await readFile(new URL(fileName, base)) });
      }
    },
  }],
  // Keep the SDK cache independent of route and shell changes.
  build: {
    copyPublicDir: false,
    rolldownOptions: {
      ...((mode==='device-review' || roadRelease(mode)) && {input:{index:entry('./index.html'),road:entry('./road.html')}}),
      output: {
        codeSplitting: {
          groups: [
            // Firestore alone imports WebChannel and re2js. Keep them out of
            // the eager Auth chunk on routes that don't subscribe to signals.
            { name: 'firestore', test: /[\\/]node_modules[\\/](?:@firebase[\\/](?:firestore|webchannel-wrapper)|re2js)[\\/]/, includeDependenciesRecursively: false },
            { name: 'firebase', test: /[\\/]node_modules[\\/]@firebase[\\/]/ },
            // Avoid a request per tiny icon shared across route boundaries.
            { name: 'icons', test: /[\\/]lucide-react[\\/].*[\\/]icons[\\/]/, minShareCount: 2 },
            // These tiny modules are already statically imported by the navigation shell.
            // Keep one request when several lazy screens need them too.
            { name: 'navigation', test: /[\\/](muteKey|useTaskNotices|socialAccess|savedSignal|returnSignals|ActionMenu|cityPlans|photoDigest)\.tsx?$/, includeDependenciesRecursively: false },
            // Load the small shared controls in families. Avoid a separate
            // round trip per field before the first Community card can render.
            { name: 'placeSearch', test: /[\\/](world|WorldSearch|useAddressField|DestinationMatches)\.tsx?$/, includeDependenciesRecursively: false },
            { name: 'feedOptions', test: /[\\/](CommunityLearning|ContentReport|DiscoveryChoices|Distribution|FeedSafety|GuideFacts)\.tsx?$/, includeDependenciesRecursively: false },
            { name: 'dayControls', test: /[\\/](DayRail|useTripClock)\.tsx?$/, includeDependenciesRecursively: false },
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
}));
