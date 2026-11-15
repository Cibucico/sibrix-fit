// Renders our own branded exercise GIFs from the app's real coach rig — one
// consistent studio look for every exercise, instead of mixed stock photos.
// Usage: npx tsx scripts/exercise-gifs.ts [outDir] [slug...]
import { Resvg } from '@resvg/resvg-js';
import { GIFEncoder, quantize, applyPalette } from 'gifenc';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { BUILDS, OUTFITS, STUDIO } from '../src/demo/characters';
import { DEMOS } from '../src/demo/moves';
import { drawFigure, drawFrontFigure, frontBounds, LAYERS, moveBounds, platesFor } from '../src/demo/rig';

const FRAMES = 24;
const SIZE = 480; // square canvas, so every GIF crops the same in a grid

function fillsFor(gender: 'female' | 'male'): Record<string, [string, number]> {
  const o = OUTFITS[gender];
  return {
    shadow: ['#000', 0.3],
    farArm: [o.skinFar[1], 1], farSleeve: [o.topFar[1], 1], farLeg: [o.skinFar[1], 1], farLegCover: [o.bottomFar[1], 1],
    farShoe: ['#aeb6c2', 1], farSole: [STUDIO.sole, 1], farMuscle: [STUDIO.muscleMain, 0.3],
    bun: [o.hair, 1], neck: [o.skin[0], 1], torso: [o.top[0], 1], hips: [o.bottom[0], 1],
    torsoSupport: [STUDIO.muscleSupport, 0.5], torsoMain: [STUDIO.muscleMain, 0.65],
    head: [o.skin[0], 1], ear: [o.skinFar[0], 1], face: [o.features, 1], hairTop: [o.hair, 1],
    nearLeg: [o.skin[0], 1], nearLegCover: [o.bottom[0], 1], nearShoe: ['#f4f6f9', 1], nearSole: [STUDIO.sole, 1],
    nearArm: [o.skin[0], 1], nearSleeve: [o.top[0], 1], shine: ['#fff', 0.18],
    limbSupport: [STUDIO.muscleSupport, 0.5], limbMain: [STUDIO.muscleMain, 0.65],
    nearProp: [STUDIO.propNear, 1], farProp: [STUDIO.prop, 1], flag: [STUDIO.flag, 0],
  };
}
const frontFills = (gender: 'female' | 'male') => {
  const o = OUTFITS[gender];
  return { hair: o.hair, skin: o.skin[0], bottom: o.bottom[0], top: o.top[0], shoes: STUDIO.shoe[0], props: STUDIO.propNear };
};

/** One exercise, rendered to an animated GIF buffer in our studio colours. */
function renderGif(slug: string, gender: 'female' | 'male'): Buffer {
  const demo = DEMOS[slug];
  if (!demo) throw new Error(`no demo for ${slug}`);
  const build = BUILDS[gender];
  const gif = GIFEncoder();
  const delay = demo.kind === 'side' ? Math.round(demo.move.duration / FRAMES) : Math.round(demo.move.duration / FRAMES);

  if (demo.kind === 'front') {
    const box = frontBounds(demo.move, build);
    const f = frontFills(gender);
    for (let i = 0; i < FRAMES; i++) {
      const p = i / FRAMES;
      const fr = drawFrontFigure(demo.move, build, p);
      const body =
        `<path d="${fr.props}" fill="${f.props}"/>` +
        `<path d="${fr.hair}" fill="${f.hair}"/>` +
        `<path d="${fr.skin}" fill="${f.skin}"/>` +
        `<path d="${fr.bottom}" fill="${f.bottom}"/>` +
        `<path d="${fr.top}" fill="${f.top}"/>` +
        `<path d="${fr.shoes}" fill="${f.shoes}"/>`;
      writeFrame(gif, body, box.x0, box.y0, box.x1, box.y1, delay);
    }
  } else {
    const barbell = demo.move.hold === 'barbell' || demo.move.hold === 'backBar';
    const weighted = demo.move.hold === 'dumbbells' || barbell;
    const plates = barbell ? platesFor(demo.move.hold === 'backBar' ? 60 : 40) : weighted ? [demo.move.hold === 'dumbbells' ? 8 : 0] : [];
    const box = moveBounds(demo.move, build, null, plates);
    const f = fillsFor(gender);
    for (let i = 0; i < FRAMES; i++) {
      const p = i / FRAMES;
      const fr = drawFigure(demo.move, build, p, { plates, bare: !weighted });
      let body = '';
      for (const pd of fr.plates) if (pd) body += `<path d="${pd}" fill="#9aa3b0" stroke="#0B0D10" stroke-width=".7"/>`;
      for (const k of LAYERS) {
        if (!fr.d[k] || !f[k]) continue;
        const [color, opacity] = f[k]!;
        if (opacity <= 0) continue;
        const op = k === 'limbMain' || k === 'torsoMain' ? 0.3 + 0.5 * fr.effort : opacity;
        body += `<path d="${fr.d[k]}" fill="${color}" fill-opacity="${op.toFixed(2)}"/>`;
      }
      writeFrame(gif, body, box.x0, box.y0, box.x1, box.y1, delay);
    }
  }
  gif.finish();
  return Buffer.from(gif.bytes());
}

function writeFrame(gif: ReturnType<typeof GIFEncoder>, inner: string, x0: number, y0: number, x1: number, y1: number, delay: number) {
  const w = x1 - x0;
  const h = y1 - y0;
  const side = Math.max(w, h) * 1.08;
  const cx = (x0 + x1) / 2;
  const vbX = cx - side / 2;
  const vbY = -y1 - (side - h) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vbX} ${vbY} ${side} ${side}" width="${SIZE}" height="${SIZE}"><rect x="${vbX}" y="${vbY}" width="${side}" height="${side}" fill="${STUDIO.scene}"/>${inner}</svg>`;
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: SIZE } }).render();
  const data = new Uint8ClampedArray(png.pixels.buffer, png.pixels.byteOffset, png.pixels.byteLength);
  const palette = quantize(data, 256);
  const index = applyPalette(data, palette);
  gif.writeFrame(index, png.width, png.height, { palette, delay, repeat: 0 });
}

async function main() {
  const [outDirArg, ...slugArgs] = process.argv.slice(2);
  const outDir = outDirArg ?? 'assets/exercise-gifs';
  mkdirSync(outDir, { recursive: true });
  const slugs = slugArgs.length ? slugArgs : Object.keys(DEMOS);
  for (const slug of slugs) {
    if (!DEMOS[slug]) {
      console.error('skip (no demo):', slug);
      continue;
    }
    const gender: 'female' | 'male' = slugs.indexOf(slug) % 2 === 0 ? 'female' : 'male';
    const buf = renderGif(slug, gender);
    writeFileSync(join(outDir, `${slug}.gif`), buf);
    console.log('wrote', slug, buf.length, 'bytes');
  }
}

void main();
