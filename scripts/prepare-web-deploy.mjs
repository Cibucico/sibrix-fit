// Writes the Vercel config into the static web export (dist/), so `vercel deploy dist`
// serves it as a single-page app with the headers the offline database needs.
// Run after `expo export -p web` (see `npm run deploy:web`).
import { existsSync, writeFileSync } from 'node:fs';

if (!existsSync('dist/index.html')) {
  console.error('dist/ is missing: run `npx expo export -p web` first.');
  process.exit(1);
}

const config = {
  cleanUrls: true,
  // Every route is the app; real files (bundles, wasm, assets) are served first.
  rewrites: [{ source: '/(.*)', destination: '/index.html' }],
  headers: [
    {
      // Cross-origin isolation: expo-sqlite's web build needs it for its worker database.
      source: '/(.*)',
      headers: [
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'Cross-Origin-Embedder-Policy', value: 'require-corp' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
      ],
    },
    {
      // Hashed bundles never change: cache them for a year.
      source: '/_expo/(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
    {
      source: '/assets/(.*)',
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    },
  ],
};

writeFileSync('dist/vercel.json', `${JSON.stringify(config, null, 2)}\n`);
console.log('Wrote dist/vercel.json');
