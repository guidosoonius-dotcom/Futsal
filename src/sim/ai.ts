import { AREA_R, DT, GOAL_HALF, HALF_L, HALF_W } from './constants.ts';
import type { Match } from './match.ts';
import type { Player, Side } from './types.ts';
import { clamp, hyp, segDist } from './util.ts';

const other = (s: Side): Side => (s === 0 ? 1 : 0);

/** Laat alle spelers die niet door een mens bestuurd worden nadenken en lopen. */
export function think(m: Match) {
  for (const side of [0, 1] as Side[]) {
    const user = m.human && side === 0;
    const mine = m.players.filter((p) => p.side === side);
    const o = m.owner();
    const attacking = m.attacking(side);
    const field = mine.filter((p) => p.role > 0);

    if (attacking) support(m, side, field);
    else defend(m, side, field, user);

    // Losse bal: de dichtstbijzijnde gaat erop af.
    if (!o && m.phase === 'play') chase(m, side, field, user);

    for (const p of mine) {
      if (user && p.id === m.controlled && !(p.role === 0 && m.ball.owner !== p.id)) continue;
      if (m.restart && m.restart.taker === p.id) {
        if (!user && m.restart.ready && p.think <= 0) distribute(m, p);
        continue;
      }
      if (p.role === 0) keep(m, p, user);
      else if (m.ball.owner === p.id) carry(m, p);
      else {
        goTo(p, p.tx, p.tz, m);
        if (!attacking && m.phase === 'play') tryTackle(m, p, user);
      }
    }
  }
}

/** Loop naar een punt; sprint als het ver is of haast heeft. */
function goTo(p: Player, x: number, z: number, m: Match, urgent = false) {
  const dx = x - p.x;
  const dz = z - p.z;
  const d = hyp(dx, dz);
  if (d < 0.15) {
    p.wx = p.wz = 0;
    return;
  }
  const k = Math.min(1, d / 0.9);
  p.wx = (dx / d) * k;
  p.wz = (dz / d) * k;
  const far = m.attacking(p.side) ? 4.5 : 2.6;
  p.sprint = urgent || p.run > 0 || (d > far && p.energy > 0.25);
}

// --- Zonder bal, eigen team valt aan ----------------------------------------------------

function support(m: Match, side: Side, field: Player[]) {
  const b = m.ball;
  const dir = m.dir[side];
  const bu = b.x * dir;
  const carrier = b.owner >= 0 ? m.players[b.owner] : b.target >= 0 ? m.players[b.target] : null;
  const cr = carrier ? carrier.role : 0;

  for (const p of field) {
    if (p === carrier) continue;
    // Loopacties: af en toe een sprint naar de tweede paal.
    p.nextRun -= DT;
    if (p.run > 0) p.run -= DT;
    else if (p.nextRun <= 0) {
      p.nextRun = m.rng.range(2.5, 5.5);
      if (p.role !== 1 && p.energy > 0.35 && bu > -6) p.run = 1.3;
    }

    let u: number;
    let v: number;
    if (p.role === 1) {
      // Laatste man: ruit, altijd achter de bal om af te spelen.
      u = clamp(bu - 5.5, -12, 4.5);
      v = b.z * 0.35;
      if (cr === 2 || cr === 3) v = b.z * 0.15;
    } else if (p.role === 4) {
      u = clamp(bu + 7, -2, 12.8);
      v = b.z > 0 ? -1.6 : 1.6;
      if (Math.abs(b.z) < 2) v = p.z > 0 ? 2 : -2;
    } else {
      const s = p.role === 2 ? -1 : 1;
      u = clamp(bu + 1.8, -9, 12.5);
      v = s * 6;
      // Speelt de spits de bal, of komt hij van de andere flank, dan naar binnen.
      if (cr === 4) {
        u = clamp(bu + 1.5, -9, 13);
        v = s * 4.8;
      } else if ((cr === 2 || cr === 3) && cr !== p.role) {
        u = clamp(bu + 2.5, -9, 13);
        v = s * 4.6;
      } else if (cr === 1 || cr === 0) u = clamp(bu + 5, -9, 9);
    }
    if (p.run > 0) {
      u = clamp(u + 5, -9, 13.6);
      v = Math.sign(-b.z || 1) * 1.8;
    }

    // Zoek vlakbij een plek waar je aanspeelbaar bent.
    if (((m.time * 60) | 0) % 9 === p.id % 9) {
      let bx = u * dir;
      let bz = v;
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r = i === 8 ? 0 : 2.4;
        const x = clamp(u * dir + Math.cos(a) * r, -HALF_L + 1.2, HALF_L - 1.2);
        const z = clamp(v + Math.sin(a) * r, -HALF_W + 0.8, HALF_W - 0.8);
        const open = clamp(m.laneClear(side, b.x, b.z, x, z), 0, 2.5);
        const foe = m.nearest(x, z, other(side));
        const room = foe ? clamp(hyp(foe.x - x, foe.z - z), 0, 3) : 3;
        const stay = hyp(p.tx - x, p.tz - z) * 0.12;
        // Houd het veld groot: niet bij een teamgenoot in de buurt gaan staan.
        let crowd = 0;
        for (const q of field) {
          if (q !== p) crowd += clamp(4.5 - hyp(q.x - x, q.z - z), 0, 4.5);
        }
        const s = open * 0.9 + room * 0.4 - r * 0.15 - stay - crowd * 0.35;
        if (s > best) {
          best = s;
          bx = x;
          bz = z;
        }
      }
      p.tx = bx;
      p.tz = bz;
    }
  }
}

// --- Zonder bal, tegenstander valt aan ----------------------------------------------------

function defend(m: Match, side: Side, field: Player[], user: boolean) {
  const b = m.ball;
  const dir = m.dir[side];
  const gx = -m.goalX(side);
  const foes = m.players.filter((p) => p.side !== side && p.role > 0);
  const press = m.teams[side].style.pressLine;
  const bu = b.x * dir;

  // Wie zet druk? De bestuurde speler als die in de buurt is, anders de dichtstbijzijnde.
  let presser = m.nearest(b.x, b.z, side);
  if (user) {
    const c = m.players[m.controlled];
    const goalSide = Math.abs(c.x - gx) < Math.abs(b.x - gx) + 0.4;
    // Is de speler gepasseerd, dan stapt een teamgenoot in.
    if (c.role > 0 && goalSide && hyp(c.x - b.x, c.z - b.z) < 5) presser = c;
    else if (!goalSide && presser === c) presser = m.nearest(b.x, b.z, side, true, c.id);
  }
  const active = bu < press || (presser && hyp(presser.x - b.x, presser.z - b.z) < 3);

  const free = field.filter((p) => p !== presser);
  // Gevaarlijkste tegenstanders eerst dekken.
  const marks = foes
    .filter((f) => f.id !== b.owner)
    .sort((p, q) => hyp(p.x - gx, p.z) - hyp(q.x - gx, q.z));
  for (const f of marks) {
    let best: Player | null = null;
    let bd = Infinity;
    for (const p of free) {
      const d = hyp(p.x - f.x, p.z - f.z);
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    if (!best) break;
    free.splice(free.indexOf(best), 1);
    // Tussen de man en het eigen doel, iets naar de bal toe.
    const l = hyp(gx - f.x, f.z) || 1;
    const back = clamp(l * 0.24, 1.1, 3.4);
    let x = f.x + ((gx - f.x) / l) * back + (b.x - f.x) * 0.08;
    const z = f.z - (f.z / l) * back + (b.z - f.z) * 0.12;
    const u = Math.min(x * dir, press);
    x = u * dir;
    best.tx = clamp(x, -HALF_L + 1, HALF_L - 1);
    best.tz = clamp(z, -HALF_W + 0.6, HALF_W - 0.6);
  }
  for (const p of free) {
    p.tx = lerpTo(gx, b.x, 0.45);
    p.tz = b.z * 0.4;
  }
  if (presser) {
    const l = hyp(gx - b.x, b.z) || 1;
    // Niet actief: zakken en de passlijn dicht houden.
    const gap = active ? (user ? 1.2 : 1.05) : 3.2;
    presser.tx = b.x + ((gx - b.x) / l) * gap;
    presser.tz = b.z - (b.z / l) * gap;
  }
}

const lerpTo = (a: number, b: number, t: number) => a + (b - a) * t;

function tryTackle(m: Match, p: Player, user: boolean) {
  const b = m.ball;
  const o = m.owner();
  if (!o || o.side === p.side || b.held || p.tackleCd > 0 || p.stun > 0 || p.lunge > 0) return;
  const d = hyp(b.x - p.x, b.z - p.z);
  if (d > 1.35) return;
  // Kans per stap; sterkere teams grijpen sneller in, eigen teamgenoten zijn voorzichtig.
  // Een mens reageert trager dan de computer, dus krijgt hij iets meer tijd aan de bal.
  const eager = user ? 0.9 : clamp(0.7 + (m.teams[p.side].rating - 4.5) * 0.3, 0.5, 2) * (m.human ? 0.65 : 1);
  if (!m.rng.chance(eager * DT)) return;
  m.startLunge(p, b.x - p.x, b.z - p.z);
  p.tackleCd = user ? 1.8 : 1.3;
}

function chase(m: Match, side: Side, field: Player[], user: boolean) {
  const b = m.ball;
  if (b.target >= 0 && m.players[b.target].side === side) {
    const p = m.players[b.target];
    const i = m.intercept(p);
    p.tx = i.x;
    p.tz = i.z;
    if (p.role > 0) p.run = Math.max(p.run, 0.05);
    return;
  }
  let best: Player | null = null;
  let bt = Infinity;
  let at = { x: b.x, z: b.z };
  for (const p of field) {
    if (p.stun > 0.3) continue;
    const i = m.intercept(p);
    const t = i.t + hyp(i.x - p.x, i.z - p.z) * 0.01;
    if (t < bt) {
      bt = t;
      best = p;
      at = i;
    }
  }
  if (!best || (user && best.id === m.controlled)) return;
  // Eerst zien wat er gebeurt, dan pas reageren.
  if (b.kind === 'pass' && b.age < m.reaction(side)) return;
  // Een pass van de ander alleen onderscheppen als het echt kan.
  if (b.target >= 0 && bt > 1.1) return;
  best.tx = at.x;
  best.tz = at.z;
  best.run = Math.max(best.run, 0.05);
}

// --- Met de bal ---------------------------------------------------------------------------

/** Schatting van de kans op een doelpunt vanaf een plek. */
export function chanceFrom(m: Match, side: Side, x: number, z: number): number {
  const gx = m.goalX(side);
  const d = hyp(gx - x, z);
  const a = Math.atan2(Math.abs(z), Math.abs(gx - x));
  let v = 0.72 * Math.exp(-Math.max(0, d - 3) / 6.5) * Math.max(0.12, Math.cos(a));
  for (const o of m.players) {
    if (o.side === side || o.role === 0) continue;
    const s = segDist(o.x, o.z, x, z, gx, 0);
    if (s.t > 0.03 && s.d < 0.7) v *= 0.5;
  }
  const k = m.players[other(side) * 5];
  if (segDist(k.x, k.z, x, z, gx, 0).d > 1.2) v *= 1.45;
  return v;
}

function bestPass(m: Match, p: Player): { q: Player | null; v: number } {
  const side = p.side;
  const style = m.teams[side].style;
  let q: Player | null = null;
  let v = -Infinity;
  for (const r of m.players) {
    if (r.side !== side || r === p || (r.role === 0 && p.role === 0)) continue;
    if (r.role === 0 && m.phase === 'restart') continue;
    const d = hyp(r.x - p.x, r.z - p.z);
    if (d < 1.5 || d > 20) continue;
    const lane = m.laneClear(side, m.ball.x, m.ball.z, r.x, r.z);
    const safe = clamp(0.35 + lane * 0.4, 0.05, 1) * (d > 13 ? 0.75 : 1);
    const gain = (r.x - p.x) * m.dir[side];
    const s =
      safe * (chanceFrom(m, side, r.x, r.z) * 0.95 + 0.09 + gain * 0.006) * style.pass -
      (1 - safe) * 0.11 -
      (r.role === 0 ? 0.09 : 0) -
      (r.id === p.from ? 0.05 : 0);
    if (s > v) {
      v = s;
      q = r;
    }
  }
  return { q, v };
}

function distribute(m: Match, p: Player) {
  const { q } = bestPass(m, p);
  const r = q ?? m.nearest(p.x, p.z, p.side, true, p.id);
  if (r) m.passTo(p, r);
}

function carry(m: Match, p: Player) {
  const side = p.side;
  const dir = m.dir[side];
  const style = m.teams[side].style;
  const rating = m.teams[side].rating;
  const foe = m.nearest(p.x, p.z, other(side));
  const fd = foe ? hyp(foe.x - p.x, foe.z - p.z) : 9;

  if (p.think <= 0) {
    p.think = m.reaction(side) * m.rng.range(0.7, 1.3);
    const noise = () => m.rng.gauss(0.035 + Math.max(0, 8 - rating) * 0.008);
    const gx = m.goalX(side);
    const dist = hyp(gx - p.x, p.z);
    const here = chanceFrom(m, side, p.x, p.z);
    const shot = (here + (dist < 5 ? 0.12 : 0)) * style.shoot + noise();
    const pass = bestPass(m, p);
    const passV = pass.v + (fd < 1.5 ? 0.07 : 0) + noise();
    const ahead = chanceFrom(m, side, p.x + dir * 2, p.z * 0.9);
    const drib = (ahead * 0.85 + 0.1) * style.dribble * (fd < 1.3 ? 0.6 : 1) + noise();

    if (shot > 0.17 && shot >= passV && shot >= drib * 0.95) {
      const k = m.players[other(side) * 5];
      const far = k.z > p.z * 0.1 ? -1 : 1;
      const corner = m.rng.chance(0.75) ? far : -far;
      m.shoot(p, corner * m.rng.range(0.8, 1.3), m.rng.range(0.35, 1));
      return;
    }
    if (pass.q && passV > drib) {
      const gain = (pass.q.x - p.x) * dir;
      m.passTo(p, pass.q, gain > 4 && pass.q.run > 0.3);
      return;
    }
    // Kies de loopricting met de meeste ruimte.
    let best = -Infinity;
    for (let i = -4; i <= 4; i++) {
      const base = Math.atan2(-p.z * 0.35, dir * Math.max(2, dist * 0.5));
      const a = base + i * 0.42;
      const x = p.x + Math.cos(a) * 2.4;
      const z = p.z + Math.sin(a) * 2.4;
      let s = -Math.abs(i) * 0.16;
      for (const o of m.players) {
        if (o.side === side || o.role === 0) continue;
        const r = segDist(o.x, o.z, p.x, p.z, x, z).d;
        if (r < 1.7) s -= (1.7 - r) * 1.1;
      }
      if (Math.abs(z) > HALF_W - 0.6 || Math.abs(x) > HALF_L - 0.7) s -= 2;
      if (s > best) {
        best = s;
        p.tx = x;
        p.tz = z;
      }
    }
  }
  const dx = p.tx - p.x;
  const dz = p.tz - p.z;
  const d = hyp(dx, dz) || 1;
  p.wx = dx / d;
  p.wz = dz / d;
  p.sprint = p.energy > 0.3 && fd < 5;
}

// --- Keeper -------------------------------------------------------------------------------

function keep(m: Match, p: Player, user: boolean) {
  const b = m.ball;
  const k = p.keeper!;
  const gx = -m.goalX(p.side);
  const out = m.dir[p.side];

  if (b.owner === p.id) {
    p.face = out > 0 ? 0 : Math.PI;
    if (!user && p.think <= 0) distribute(m, p);
    return;
  }
  const o = m.owner();

  // Schot onderweg: na de reactietijd naar de bal duiken.
  const vIn = -b.vx * out;
  if (!o && vIn > 6.5 && m.phase === 'play') {
    const t = (Math.abs(b.x - gx) - Math.abs(p.x - gx)) / vIn;
    if (t > -0.05 && t < 1.3) {
      const z = b.z + b.vz * Math.max(0, t);
      const react = 0.37 - 0.015 * k.reflex;
      if (Math.abs(z) < GOAL_HALF + 0.7 && b.age > react) {
        const need = z - p.z;
        const max = 1.7 + 0.25 * k.reach;
        const v = clamp(need / Math.max(0.05, t), -max, max);
        if (Math.abs(need) > 0.45 && p.dive <= 0) {
          p.dive = 0.5;
          p.diveDir = Math.sign(need) * Math.max(2.2, Math.abs(v));
        } else if (p.dive <= 0) p.wz = clamp(need * 2, -1, 1);
      }
      return;
    }
  }

  const bd = hyp(b.x - gx, b.z);
  // Losse bal in het eigen gebied oprapen.
  if (!o && m.phase === 'play' && m.inArea(p.side, b.x, b.z) && hyp(b.vx, b.vz) < 7) {
    const foe = m.nearest(b.x, b.z, other(p.side));
    const mine = hyp(b.x - p.x, b.z - p.z);
    if (!foe || mine < hyp(foe.x - b.x, foe.z - b.z) + 0.6) {
      goTo(p, b.x, b.z, m, true);
      return;
    }
  }
  // Aanvaller vlakbij: de bal van zijn voeten pakken.
  if (o && o.side !== p.side && !b.held && m.phase === 'play') {
    const d = hyp(b.x - p.x, b.z - p.z);
    if (d < 1.05 && p.tackleCd <= 0 && p.stun <= 0) {
      p.tackleCd = 0.9;
      if (m.rng.chance(clamp(0.42 + 0.045 * (k.rushing - o.stats.technique), 0.15, 0.8))) {
        o.stun = 0.4;
        o.noTouch = 0.6;
        m.takeBall(p, true);
        p.think = 0.8;
        m.events.push({ type: 'save', player: p.id });
        return;
      }
      p.stun = 0.45;
    }
  }

  // Positie: op de lijn tussen bal en doel, verder uit het doel bij gevaar dichtbij.
  let off = clamp(2.4 - bd * 0.07, 0.6, 2);
  if (o && o.side !== p.side && bd < 7) {
    const cover = m.nearest(b.x, b.z, p.side);
    const alone = !cover || hyp(cover.x - gx, cover.z) > bd - 0.3;
    if (alone) off = clamp(bd - 2.2, 0.8, 1.6 + 0.22 * k.rushing);
  }
  off = Math.min(off, AREA_R - 0.5);
  const l = bd || 1;
  const x = gx + ((b.x - gx) / l) * off;
  const z = clamp((b.z / l) * off, -GOAL_HALF, GOAL_HALF);
  goTo(p, x, z, m, hyp(x - p.x, z - p.z) > 1.2);
}
