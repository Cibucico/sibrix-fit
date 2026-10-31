// Writes the Vercel config into the static web export (dist/), so `vercel deploy dist`
// serves it as a single-page app with the headers the offline database needs.
// Run after `expo export -p web` (see `npm run deploy:web`).
import { copyFileSync, existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

if (!existsSync('dist/index.html')) {
  console.error('dist/ is missing: run `npx expo export -p web` first.');
  process.exit(1);
}

// Vercel never uploads folders named node_modules, but Expo exports package
// assets (e.g. expo-sqlite's wasm) under assets/node_modules. Rename the folder
// and point the bundles at the new path.
if (existsSync('dist/assets/node_modules')) {
  renameSync('dist/assets/node_modules', 'dist/assets/pkg');
  const walk = (dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  for (const file of walk('dist').filter((f) => /\.(js|html|json)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    if (text.includes('assets/node_modules/')) writeFileSync(file, text.replaceAll('assets/node_modules/', 'assets/pkg/'));
  }
}

// expo-sqlite's worker fetches `wa-sqlite.wasm` from its own folder.
const wasmDir = 'dist/assets/pkg/expo-sqlite/web/wa-sqlite';
const wasm = existsSync(wasmDir) && readdirSync(wasmDir).find((f) => f.endsWith('.wasm'));
if (wasm) copyFileSync(`${wasmDir}/${wasm}`, 'dist/_expo/static/js/web/wa-sqlite.wasm');

const config = {
  cleanUrls: true,
  // Every route is the app; real files (bundles, wasm, assets) are served first.
  rewrites: [{ source: '/(.*)', destination: '/index.html' }],
  headers: [
    {
      // No cross-origin isolation: in production builds Expo then wraps the database
      // worker in a blob URL, which breaks its wasm download. The OPFS database works without it.
      source: '/(.*)',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
      ],
    },
    {
      // Assets are content-hashed (bundles are rewritten above, so they are not cached as immutable).
      source: '/assets/(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
};

writeFileSync('dist/vercel.json', `${JSON.stringify(config, null, 2)}\n`);
console.log('Wrote dist/vercel.json');
