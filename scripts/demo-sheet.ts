// Renders every exercise animation (key frames and each common mistake) to one
// HTML contact sheet, to review poses quickly: `npm run demo:sheet -- out.html [slugs] [cellWidth]`.
import { writeFileSync } from 'node:fs';
import { BUILDS, OUTFITS, STUDIO } from '../src/demo/characters';
import { DEMOS } from '../src/demo/moves';
import { drawFigure, drawFrontFigure, drawGhost, frontBounds, LAYERS, moveBounds, PLATES } from '../src/demo/rig';
import { figureFocus } from '../src/features/muscles/mapping';
import type { MuscleGroup } from '../src/lib/schemas/content';
const seed = require('../supabase/seed/exercises.seed.json') as { exercises: { slug: string; muscle_groups: MuscleGroup[]; common_mistakes: string[] }[] };
const grad = (id: string, a: readonly string[]) => `<linearGradient id="${id}" x1="0" y1="0" x2="0.3" y2="1"><stop offset="0" stop-color="${a[0]}"/><stop offset="1" stop-color="${a[1]}"/></linearGradient>`;
let defs = '<defs>' + grad('shoe', STUDIO.shoe) + grad('shoeFar', STUDIO.shoeFar);
for (const g of ['female', 'male'] as const) { const o = OUTFITS[g]; for (const k of ['skin', 'skinFar', 'top', 'topFar', 'bottom', 'bottomFar'] as const) defs += grad(`${g}-${k}`, o[k]); }
defs += '</defs>';
const paint = (g: 'female' | 'male', k: string): [string, number] => {
  const o = OUTFITS[g];
  const m: Record<string, [string, number]> = {
    shadow: ['#000', 0.35], scene: [STUDIO.scene, 1], farProp: [STUDIO.prop, 1], farArm: [`url(#${g}-skinFar)`, 1], farSleeve: [`url(#${g}-topFar)`, 1],
    farLeg: [`url(#${g}-skinFar)`, 1], farLegCover: [`url(#${g}-bottomFar)`, 1], farShoe: ['url(#shoeFar)', 1], farSole: [STUDIO.sole, 1], farMuscle: [STUDIO.muscleMain, 0.4],
    bun: [o.hair, 1], neck: [`url(#${g}-skin)`, 1], torso: [`url(#${g}-top)`, 1], hips: [`url(#${g}-bottom)`, 1], torsoSupport: [STUDIO.muscleSupport, 0.6], torsoMain: [STUDIO.muscleMain, 0.75],
    head: [`url(#${g}-skin)`, 1], ear: [o.skinFar[0], 1], face: [o.features, 1], hairTop: [o.hair, 1], nearLeg: [`url(#${g}-skin)`, 1], nearLegCover: [`url(#${g}-bottom)`, 1],
    nearShoe: ['url(#shoe)', 1], nearSole: [STUDIO.sole, 1], nearArm: [`url(#${g}-skin)`, 1], nearSleeve: [`url(#${g}-top)`, 1], shine: ['#fff', 0.22],
    limbSupport: [STUDIO.muscleSupport, 0.6], limbMain: [STUDIO.muscleMain, 0.75], nearProp: [STUDIO.propNear, 1], flag: [STUDIO.flag, 0.25],
  };
  return m[k]!;
};
const only = process.argv[3] ? process.argv[3].split(',') : null;
let html = `<html><body style="background:#0B0D10;color:#ddd;font:11px sans-serif;margin:6px"><svg width="0" height="0">${defs}</svg>`;
for (const [slug, demo] of Object.entries(DEMOS)) {
  if (only && !only.includes(slug)) continue;
  const ex = seed.exercises.find((e) => e.slug === slug)!;
  const focus = figureFocus(ex.muscle_groups);
  html += `<div style="margin:4px 0">${slug}</div><div style="display:flex;gap:3px;flex-wrap:wrap">`;
  const cells: { g: 'female' | 'male'; ph: number; fi: number | null }[] = [
    { g: 'female', ph: 0, fi: null }, { g: 'female', ph: 0.45, fi: null }, { g: 'male', ph: 0.2, fi: null }, { g: 'male', ph: 0.45, fi: null },
  ];
  demo.faults.forEach((f, i) => { if (f) cells.push({ g: i % 2 ? 'male' : 'female', ph: 0.5, fi: i }); });
  for (const c of cells) {
    const b = BUILDS[c.g];
    let body = '';
    let bx: { x0: number; x1: number; y0: number; y1: number };
    if (demo.kind === 'side') {
      const fault = c.fi === null ? null : demo.faults[c.fi]!;
      const plates = demo.move.hold === 'barbell' || demo.move.hold === 'backBar' ? [20, 10] : [];
      bx = moveBounds(demo.move, b, fault, plates);
      const fr = drawFigure(demo.move, b, c.ph, { fault, focus, plates });
      if (fault) body += `<path d="${drawGhost(demo.move, b, c.ph)}" fill="${STUDIO.ghost}" fill-opacity="0.16" stroke="${STUDIO.ghost}" stroke-opacity="0.55" stroke-width="0.8"/>`;
      body += LAYERS.filter((k) => fr.d[k]).map((k) => { const [f, o] = paint(c.g, k); return `<path d="${fr.d[k]}" fill="${f}" fill-opacity="${o}"${k === 'flag' ? ` stroke="${STUDIO.flag}" stroke-width="2"` : ''}/>`; }).join('');
      body += fr.plates.map((d, i) => d ? `<path d="${d}" fill="${i < plates.length ? PLATES.find((p) => p.kg === plates[i])!.color : '#C9CED6'}" stroke="#000" stroke-width="0.6"/>` : '').join('');
    } else {
      const fault = c.fi === null ? null : demo.faults[c.fi]!;
      bx = frontBounds(demo.move, b);
      const f = drawFrontFigure(demo.move, b, c.ph, fault);
      if (fault) body += `<path d="${drawFrontFigure(demo.move, b, c.ph).outline}" fill="${STUDIO.ghost}" fill-opacity="0.16" stroke="${STUDIO.ghost}" stroke-width="0.8"/>`;
      body += `<path d="${f.hair}" fill="${OUTFITS[c.g].hair}"/><path d="${f.skin}" fill="url(#${c.g}-skin)"/><path d="${f.bottom}" fill="url(#${c.g}-bottom)"/><path d="${f.top}" fill="url(#${c.g}-top)"/><path d="${f.shoes}" fill="url(#shoe)"/><path d="${f.props}" fill="${STUDIO.propNear}"/>`;
      if (f.flag) body += `<path d="${f.flag}" fill="${STUDIO.flag}" fill-opacity="0.2" stroke="${STUDIO.flag}" stroke-width="2"/>`;
    }
    const label = c.fi === null ? `${c.g} ${c.ph}` : `✕ ${ex.common_mistakes[c.fi]}`;
    html += `<div><svg width="${process.argv[4] ?? 150}" height="${Math.round((Number(process.argv[4] ?? 150)) * 0.78)}" viewBox="${bx.x0} ${-bx.y1} ${bx.x1 - bx.x0} ${bx.y1 - bx.y0}" style="background:${STUDIO.stageCenter}"><rect x="${bx.x0}" y="0" width="${bx.x1 - bx.x0}" height="${-bx.y0}" fill="${STUDIO.floor}"/>${body}</svg><div style="width:${process.argv[4] ?? 150}px;color:${c.fi === null ? '#aaa' : '#f88'}">${label}</div></div>`;
  }
  html += '</div>';
}
writeFileSync(process.argv[2]!, html + '</body></html>');
