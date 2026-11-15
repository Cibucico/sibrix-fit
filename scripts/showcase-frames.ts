// Renders animation frames from the app's real coach rig, for the marketing showcase page.
// Usage: npx tsx scripts/showcase-frames.ts <out.js>
import { writeFileSync } from 'node:fs';

import { BUILDS, OUTFITS, STUDIO } from '../src/demo/characters';
import { DEMOS } from '../src/demo/moves';
import { drawFigure, drawGhost, LAYERS, moveBounds, PLATES, platesFor } from '../src/demo/rig';
import { bounds3D, drawFigure3D, LAYERS_3D } from '../src/demo/rig3d';
import { figureFocus } from '../src/features/muscles/mapping';

type G = 'female' | 'male';
const N = 36;

function fills(g: G): Record<string, [string, number]> {
  const o = OUTFITS[g];
  return {
    shadow: ['#000', 0.35], scene: [STUDIO.scene, 1], farProp: [STUDIO.prop, 1], farArm: [o.skinFar[1], 1], farSleeve: [o.topFar[1], 1],
    farLeg: [o.skinFar[1], 1], farLegCover: [o.bottomFar[1], 1], farShoe: ['#aeb6c2', 1], farSole: [STUDIO.sole, 1], farMuscle: [STUDIO.muscleMain, 0.35],
    bun: [o.hair, 1], neck: [o.skin[0], 1], torso: [o.top[0], 1], hips: [o.bottom[0], 1], torsoSupport: [STUDIO.muscleSupport, 0.55], torsoMain: [STUDIO.muscleMain, 0.7],
    head: [o.skin[0], 1], ear: [o.skinFar[0], 1], face: [o.features, 1], hairTop: [o.hair, 1], nearLeg: [o.skin[0], 1], nearLegCover: [o.bottom[0], 1],
    nearShoe: ['#f4f6f9', 1], nearSole: [STUDIO.sole, 1], nearArm: [o.skin[0], 1], nearSleeve: [o.top[0], 1], shine: ['#fff', 0.2],
    limbSupport: [STUDIO.muscleSupport, 0.55], limbMain: [STUDIO.muscleMain, 0.7], nearProp: [STUDIO.propNear, 1], flag: [STUDIO.flag, 0.25],
  };
}

function side(slug: string, g: G, mistake: number | null, kg = 0) {
  const d = DEMOS[slug]!;
  if (d.kind !== 'side') throw new Error(slug);
  const b = BUILDS[g];
  const fault = mistake === null ? null : d.faults[mistake]!;
  const focus = figureFocus((require('../supabase/seed/exercises.seed.json') as { exercises: { slug: string; muscle_groups: never[] }[] }).exercises.find((e) => e.slug === slug)!.muscle_groups);
  const bx = moveBounds(d.move, b, fault, kg && (d.move.hold === 'barbell' || d.move.hold === 'backBar') ? [25] : null);
  const f = fills(g);
  const frames = Array.from({ length: N }, (_, i) => {
    const p = i / N;
    const barbell = d.move.hold === 'barbell' || d.move.hold === 'backBar';
    const plates = kg ? (barbell ? platesFor(kg) : [kg]) : [];
    const fr = drawFigure(d.move, b, p, { fault, focus, bare: !kg, plates });
    const plateSvg = (from: number, to: number) =>
      fr.plates
        .slice(from, to)
        .map((pd, j) => (pd ? `<path d="${pd}" fill="${from + j >= 8 ? '#C9CED6' : (PLATES.find((x) => x.kg === plates[from + j])?.color ?? '#888')}" stroke="#0B0D10" stroke-width=".7"/>` : ''))
        .join('');
    let s = plateSvg(0, 8) + (fault ? `<path d="${drawGhost(d.move, b, p)}" fill="#5BE38A" fill-opacity=".16" stroke="#5BE38A" stroke-opacity=".6" stroke-width=".8"/>` : '');
    for (const k of LAYERS) {
      if (!fr.d[k] || !f[k]) continue;
      const [c, o] = f[k];
      const op = k === 'limbMain' || k === 'torsoMain' ? 0.35 + 0.55 * fr.effort : o;
      s += `<path d="${fr.d[k]}" fill="${c}" fill-opacity="${op.toFixed(2)}"${k === 'flag' ? ' stroke="#FF3B3B" stroke-width="2"' : ''}/>`;
    }
    return s + plateSvg(8, 9);
  });
  return { viewBox: `${bx.x0} ${-bx.y1} ${bx.x1 - bx.x0} ${bx.y1 - bx.y0}`, floorY: 0, x0: bx.x0, w: bx.x1 - bx.x0, frames, duration: d.move.duration / (fault?.speed ?? 1) };
}

function turntable() {
  const d = DEMOS['back-squat']!;
  if (d.kind !== 'side') throw new Error();
  const b = BUILDS.male;
  const o = OUTFITS.male;
  const plates = platesFor(100);
  const bx = bounds3D(d.move, b, true);
  const col: Record<string, string> = {
    shadow: '#000', bar: '#C9CED6', backSkin: o.skinFar[1], backCover: o.bottomFar[1], backShoe: '#aeb6c2', hips: o.bottom[0], torso: o.top[0],
    neck: o.skin[0], head: o.skin[0], hair: o.hair, face: o.features, frontSkin: o.skin[0], frontCover: o.bottom[0], frontShoe: '#f4f6f9',
  };
  const plateColor = (i: number) => PLATES.find((p) => p.kg === plates[i % 8])?.color ?? '#888';
  const frames = Array.from({ length: 72 }, (_, i) => {
    const fr = drawFigure3D(d.move, b, (i / 24) % 1, 35 + i * 5, { plates, weights: true });
    let s = fr.backPlates.map((p, j) => (p ? `<path d="${p}" fill="${plateColor(j)}" stroke="#0B0D10" stroke-width=".7"/>` : '')).join('');
    for (const k of LAYERS_3D) if (fr.d[k]) s += `<path d="${fr.d[k]}" fill="${col[k]}"${k === 'shadow' ? ' fill-opacity=".4"' : ''}/>`;
    s += fr.frontPlates.map((p, j) => (p ? `<path d="${p}" fill="${plateColor(j)}" stroke="#0B0D10" stroke-width=".7"/>` : '')).join('');
    return s;
  });
  return { viewBox: `${bx.x0} ${-bx.y1} ${bx.x1 - bx.x0} ${bx.y1 - bx.y0}`, frames, duration: 4800 };
}

const data = {
  squat: side('bodyweight-squat', 'female', null),
  pushup: side('push-up', 'male', null),
  mistake: side('push-up', 'female', 0),
  lunge: side('reverse-lunge', 'male', null),
  turn: turntable(),
  deadlift: side('deadlift', 'male', null, 100),
  bench: side('bench-press', 'female', null, 50),
  ohp: side('overhead-press', 'male', null, 50),
  row: side('barbell-row', 'female', null, 50),
  dbrow: side('dumbbell-row', 'male', null, 22),
  rdl: side('dumbbell-romanian-deadlift', 'female', null, 14),
};
writeFileSync(process.argv[2]!, `window.SF=${JSON.stringify(data)};`);
console.log('ok', Object.keys(data).map((k) => `${k}:${(data as Record<string, { frames: string[] }>)[k]!.frames.length}`).join(' '));
