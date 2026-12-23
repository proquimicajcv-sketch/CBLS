import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import {defineConfig, loadEnv, type Plugin} from 'vite';

function cblsServiceWorkerPrecachePlugin(buildHash: string): Plugin {
  return {
    name: 'cbls-sw-precache',
    apply: 'build',
    writeBundle(options) {
      const outDir = options.dir ? path.resolve(options.dir) : path.resolve('dist');
      const swPath = path.join(outDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const discoveredUrls: string[] = ['/'];
      const shellStaticFiles = new Set([
        '/index.html',
        '/manifest.json',
        '/icon.svg',
        '/favicon-32x32.png',
        '/pwa-192x192.png',
        '/pwa-512x512.png',
        '/pwa-maskable-512x512.png',
        '/apple-touch-icon.png',
      ]);
      const hashedAssetExt = new Set(['.js', '.css', '.woff', '.woff2']);

      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            const relDir = '/' + path.relative(outDir, full).replace(/\\/g, '/');
            // Never eagerly precache heavy media folders on SW install (served on-demand Cache-First via cbls-especies-v1)
            if (
              relDir === '/huellas' ||
              relDir === '/sonidos' ||
              relDir === '/species' ||
              relDir === '/img' ||
              relDir === '/academia' ||
              relDir === '/assets/aistudio'
            ) {
              continue;
            }
            walk(full);
            continue;
          }
          const rel = '/' + path.relative(outDir, full).replace(/\\/g, '/');
          if (rel === '/sw.js' || rel === '/version.json') continue;
          if (shellStaticFiles.has(rel)) {
            discoveredUrls.push(rel);
            continue;
          }
          const ext = path.extname(entry.name).toLowerCase();
          if (rel.startsWith('/assets/') && hashedAssetExt.has(ext)) {
            discoveredUrls.push(rel);
          }
        }
      };

      walk(outDir);
      const uniqueUrls = Array.from(new Set(discoveredUrls)).sort();

      let swContent = fs.readFileSync(swPath, 'utf8');
      swContent = swContent
        .replace(
          /\/\* __CBLS_BUILD_HASH__ \*\/ '[^']*'/,
          `/* __CBLS_BUILD_HASH__ */ '${buildHash}'`,
        )
        .replace(
          /\/\* __CBLS_PRECACHE_MANIFEST__ \*\/ \[\]/,
          `/* __CBLS_PRECACHE_MANIFEST__ */ ${JSON.stringify(uniqueUrls, null, 2)}`,
        );

      fs.writeFileSync(swPath, swContent, 'utf8');
      fs.writeFileSync(
        path.join(outDir, 'version.json'),
        JSON.stringify(
          {
            buildHash,
            builtAt: new Date().toISOString(),
          },
          null,
          2,
        ),
        'utf8',
      );
    },
  };
}

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, process.cwd(), '');
  const buildHash = mode === 'production' ? `v${Date.now().toString(36)}` : 'dev-live';
  const mapsApiKey =
    env.VITE_GOOGLE_MAPS_API_KEY ||
    env.GOOGLE_MAPS_API_KEY ||
    env.VITE_MAPS_API_KEY ||
    env.MAPS_API_KEY ||
    env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.VITE_MAPS_API_KEY ||
    process.env.MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    '';

  return {
    plugins: [react(), tailwindcss(), cblsServiceWorkerPrecachePlugin(buildHash)],
    define: {
      __GOOGLE_MAPS_API_KEY__: JSON.stringify(mapsApiKey),
      __CBLS_BUILD_HASH__: JSON.stringify(buildHash),
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
