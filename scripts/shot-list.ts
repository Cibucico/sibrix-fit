// Builds the gym filming shot list (HTML, print to PDF) with each exercise drawn by the app's coach.
// Usage: npx tsx scripts/shot-list.ts <out.html>
import { writeFileSync } from 'node:fs';

import { BUILDS, OUTFITS, STUDIO } from '../src/demo/characters';
import { DEMOS } from '../src/demo/moves';
import { drawFigure, drawFrontFigure, frontBounds, LAYERS, moveBounds } from '../src/demo/rig';

const seed = require('../supabase/seed/exercises.seed.json') as { exercises: { slug: string; name: string }[] };

const ANGLES: Record<string, { a: string[]; note: string }> = {
  'bodyweight-squat': { a: ['Side', '45°', 'Front'], note: 'Front shows knees tracking over toes' },
  'goblet-squat': { a: ['Side', '45°', 'Front'], note: 'Dumbbell tight to chest' },
  'box-squat': { a: ['Side', '45°'], note: '' },
  'back-squat': { a: ['Side', '45°', 'Front'], note: 'In a rack; film the unrack once' },
  'reverse-lunge': { a: ['Side', '45°', 'Front'], note: '' },
  'split-squat': { a: ['Side', '45°'], note: '' },
  'bulgarian-split-squat': { a: ['Side', '45°'], note: 'Bench behind' },
  'wall-sit': { a: ['Side'], note: '15 s hold' },
  'dumbbell-step-up': { a: ['Side', '45°'], note: '' },
  'push-up': { a: ['Side', '45°'], note: 'Camera at floor height' },
  'knee-push-up': { a: ['Side'], note: 'Camera low' },
  'incline-push-up': { a: ['Side'], note: 'Bench' },
  'decline-push-up': { a: ['Side'], note: 'Feet on bench' },
  'pike-push-up': { a: ['Side'], note: '' },
  'wall-push-up': { a: ['Side'], note: '' },
  'chair-dip': { a: ['Side', '45°'], note: '' },
  'glute-bridge': { a: ['Side'], note: 'Camera low' },
  'single-leg-glute-bridge': { a: ['Side'], note: 'Camera low' },
  'dumbbell-romanian-deadlift': { a: ['Side', '45°'], note: '' },
  deadlift: { a: ['Side', '45°', 'Front'], note: 'Bar over mid-foot' },
  'barbell-row': { a: ['Side', '45°'], note: '' },
  'dumbbell-row': { a: ['Side', '45°'], note: 'Knee and hand on bench' },
  'inverted-row': { a: ['Side'], note: 'Bar or Smith machine' },
  'bench-press': { a: ['Side', '45°'], note: '' },
  'dumbbell-bench-press': { a: ['Side', '45°'], note: '' },
  'overhead-press': { a: ['Side', 'Front'], note: '' },
  'dumbbell-shoulder-press': { a: ['Side', 'Front'], note: '' },
  'dumbbell-lateral-raise': { a: ['Front', '45°'], note: 'Front is the key angle' },
  'dumbbell-biceps-curl': { a: ['Side', 'Front'], note: '' },
  'dumbbell-overhead-triceps-extension': { a: ['Side', '45°'], note: '' },
  'dumbbell-farmers-carry': { a: ['Side', 'Front'], note: 'Walk past the camera' },
  'forearm-plank': { a: ['Side'], note: '15 s hold, camera low' },
  'side-plank': { a: ['Front'], note: 'Camera low' },
  'bird-dog': { a: ['Side'], note: '' },
  'dead-bug': { a: ['Side', '45°'], note: '' },
  'hollow-hold': { a: ['Side'], note: '15 s hold' },
  superman: { a: ['Side'], note: '' },
  'mountain-climber': { a: ['Side'], note: '' },
  'jumping-jack': { a: ['Front'], note: '' },
  burpee: { a: ['Side', '45°'], note: '' },
};

const o = OUTFITS.male;
const FILL: Record<string, string> = {
  farArm: o.skinFar[1], farLeg: o.skinFar[1], farSleeve: o.topFar[1], farLegCover: o.bottomFar[1],
  farShoe: '#9aa3b0', farSole: STUDIO.sole, neck: o.skin[0], torso: o.top[0], hips: o.bottom[0],
  head: o.skin[0], ear: o.skinFar[0], face: o.features, hairTop: o.hair, nearLeg: o.skin[0],
  nearLegCover: o.bottom[0], nearShoe: '#f2f4f7', nearSole: STUDIO.sole, nearArm: o.skin[0], nearSleeve: o.top[0],
  scene: '#8a93a1', nearProp: '#4f5869', farProp: '#3a404c',
};

function figure(slug: string): string {
  const d = DEMOS[slug]!;
  const b = BUILDS.male;
  if (d.kind === 'front') {
    const bx = frontBounds(d.move, b);
    const f = drawFrontFigure(d.move, b, 0.45);
    return `<svg viewBox="${bx.x0} ${-bx.y1} ${bx.x1 - bx.x0} ${bx.y1 - bx.y0}"><path d="${f.skin}" fill="${o.skin[0]}"/><path d="${f.bottom}" fill="${o.bottom[0]}"/><path d="${f.top}" fill="${o.top[0]}"/><path d="${f.hair}" fill="${o.hair}"/><path d="${f.props}" fill="#4f5869"/></svg>`;
  }
  const bx = moveBounds(d.move, b);
  const f = drawFigure(d.move, b, 0.45, { bare: true });
  const paths = LAYERS.filter((k) => f.d[k] && FILL[k])
    .map((k) => `<path d="${f.d[k]}" fill="${FILL[k]}"/>`)
    .join('');
  return `<svg viewBox="${bx.x0} ${-bx.y1} ${bx.x1 - bx.x0} ${bx.y1 - bx.y0}"><rect x="${bx.x0}" y="0" width="${bx.x1 - bx.x0}" height="8" fill="#d9dde3"/>${paths}</svg>`;
}

/** Top-down camera diagram: the person in the middle facing the arrow, phones at each angle. */
function cameras(list: string[]): string {
  const pos: Record<string, [number, number]> = { Side: [50, 8], '45°': [82, 20], Front: [94, 50] };
  const cams = list
    .map((a) => {
      const [x, y] = pos[a]!;
      return `<line x1="50" y1="50" x2="${x}" y2="${y}" stroke="#9cbf1f" stroke-width="1.5" stroke-dasharray="3 2"/><rect x="${x - 6}" y="${y - 4}" width="12" height="8" rx="2" fill="#0B0D10"/><text x="${x}" y="${y + 14}" font-size="8" text-anchor="middle" fill="#333">${a}</text>`;
    })
    .join('');
  return `<svg viewBox="0 -4 108 70"><circle cx="50" cy="50" r="7" fill="#e3e7ec" stroke="#555"/><line x1="50" y1="50" x2="64" y2="50" stroke="#555" stroke-width="2"/><polygon points="64,46 70,50 64,54" fill="#555"/>${cams}</svg>`;
}

const fileName = (slug: string, a: string) => `${slug}-${a === '45°' ? '45' : a.toLowerCase()}.mp4`;

const cards = seed.exercises
  .filter((e) => ANGLES[e.slug] && DEMOS[e.slug])
  .map((e, i) => {
    const spec = ANGLES[e.slug]!;
    return `<div class="card"><div class="fig">${figure(e.slug)}</div><div class="info"><span class="num">${i + 1}</span><h3>${e.name}</h3><p class="file">${spec.a.map((a) => fileName(e.slug, a)).join('<br>')}</p>${spec.note ? `<p class="note">${spec.note}</p>` : ''}</div><div class="cam">${cameras(spec.a)}<p>${spec.a.join(' + ')}</p></div></div>`;
  })
  .join('');

const html = `<!doctype html><html><head><meta charset="utf-8"><title>Sibrix Fit Gym Filming Shot List</title><style>
@page{size:A4;margin:12mm}body{font-family:Segoe UI,Arial,sans-serif;color:#15181e;margin:0}
.cover{background:#0B0D10;color:#F4F6F9;padding:22px 26px;border-radius:14px;margin-bottom:14px}
.cover h1{margin:0 0 6px;font-size:26px}.cover h1 span{color:#C6F432}.cover p{margin:4px 0;color:#A9B1BE;font-size:12.5px;line-height:1.45}
.rules{display:grid;grid-template-columns:1fr 1fr;gap:6px 18px;margin-top:10px;font-size:12px;color:#F4F6F9}
.rules div::before{content:"\\2713  ";color:#C6F432;font-weight:700}
.card{display:grid;grid-template-columns:130px 1fr 120px;gap:12px;align-items:center;border:1px solid #e3e7ec;border-radius:12px;padding:8px 12px;margin-bottom:7px;break-inside:avoid}
.fig svg{width:130px;height:90px;background:#f5f7fa;border-radius:8px}.cam svg{width:112px;height:72px}.cam p{margin:0;text-align:center;font-size:11px;font-weight:700;color:#3e5c8a}
h3{margin:2px 0 3px;font-size:15px}.num{display:inline-block;background:#C6F432;color:#0B0D10;font-weight:800;border-radius:6px;padding:0 7px;font-size:12px}
.file{margin:0;font-family:Consolas,monospace;font-size:10.5px;color:#555}.note{margin:3px 0 0;font-size:11.5px;color:#b0451f}
</style></head><body>
<div class="cover"><h1>Sibrix Fit <span>Gym Filming Shot List</span></h1>
<p>Film each exercise at the camera angles shown. The drawing shows how the app's coach does the move, so match it. The diagram is a top-down view: the person faces the arrow, and each black box is where the phone goes.</p>
<div class="rules"><div>Phone landscape on a tripod at hip height</div><div>3-4 m away, whole body in frame</div><div>Plain background, even light, nobody behind</div><div>3 slow, perfect reps (holds: 15 s)</div><div>2 s standing still at start and end</div><div>Name files exactly as listed</div><div>Floor exercises: camera at floor height</div><div>Bonus: film common mistakes too</div></div></div>
${cards}</body></html>`;

writeFileSync(process.argv[2]!, html);
console.log('wrote', process.argv[2]);
