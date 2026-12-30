import type { Control } from '../src/sim/types.ts';
import type { Match } from '../src/sim/match.ts';
import { Rng, hyp } from '../src/sim/util.ts';

/** Een matige speler die alleen via joystick en knoppen speelt, zoals een mens. */
export function robot(seed: number) {
  const rng = new Rng(seed + 77);
  let input: Control = { x: 0, z: 0, a: false, b: false };
  let wait = 0;
  let hold = 0;
  return (m: Match): Control => {
    if (hold > 0) {
      hold--;
      if (hold === 0) input = { ...input, a: false, b: false };
      return input;
    }
    if (--wait > 0) return input;
    wait = 12; // vijf beslissingen per seconde
    const p = m.players[m.controlled];
    const b = m.ball;
    const gx = m.goalX(0);
    const toward = (x: number, z: number) => {
      const l = hyp(x - p.x, z - p.z) || 1;
      return { x: (x - p.x) / l, z: (z - p.z) / l };
    };
    input = { x: 0, z: 0, a: false, b: false };
    if (b.owner === p.id) {
      const d = hyp(gx - p.x, p.z);
      const foe = m.nearest(p.x, p.z, 1)!;
      const near = hyp(foe.x - p.x, foe.z - p.z);
      if (b.held) {
        input = { x: m.dir[0], z: rng.range(-0.8, 0.8), a: true, b: false };
        hold = 5;
      } else if (d < 9.5 && rng.chance(0.4)) {
        input = { ...toward(gx, rng.range(-1, 1) * 4), a: false, b: true };
        hold = 8 + Math.floor(rng.range(0, 24));
      } else if (near < 2.4 && rng.chance(0.4)) {
        // Pass naar de vrijste teamgenoot, met wat menselijke afwijking.
        let best = m.players[1];
        let bs = -Infinity;
        for (const q of m.players) {
          if (q.side !== 0 || q === p || q.role === 0) continue;
          const s = m.laneClear(0, p.x, p.z, q.x, q.z) + (q.x - p.x) * m.dir[0] * 0.2;
          if (s > bs) {
            bs = s;
            best = q;
          }
        }
        input = { ...toward(best.x + rng.range(-1, 1), best.z + rng.range(-1, 1)), a: true, b: false };
        hold = 5;
      } else input = { ...toward(gx, p.z * 0.4 + rng.range(-3, 3)), a: false, b: false, s: near > 4 };
    } else if (!m.attacking(0)) {
      const o = m.owner();
      if (o) {
        input = { ...toward(b.x, b.z), a: false, b: true };
        hold = 20;
      } else input = { ...toward(b.x, b.z), a: false, b: false, s: true };
    }
    return input;
  };
}
