import { describe, expect, it } from 'vitest';
import { DEFAULT_FOUR, SQUAD, lineUp } from '../src/data/alphia.ts';
import { OPPONENTS, buildOpponent, ratingFromPoints } from '../src/data/tegenstanders.ts';
import { DT, HALF_L, HALF_TIME, HALF_W } from '../src/sim/constants.ts';
import { Match } from '../src/sim/match.ts';
import type { Control, MatchEvent } from '../src/sim/types.ts';
import { robot } from '../scripts/robot.ts';

const IDLE: Control = { x: 0, z: 0, a: false, b: false };
const make = (seed = 1, human = true, opp = 1) =>
  new Match(lineUp(DEFAULT_FOUR), buildOpponent(OPPONENTS[opp]), seed, human);

function run(m: Match, seconds: number, input: Control | ((m: Match) => Control) = IDLE) {
  const events: MatchEvent[] = [];
  for (let i = 0; i < seconds / DT; i++) {
    m.step(typeof input === 'function' ? input(m) : input);
    events.push(...m.events.splice(0));
  }
  return events;
}

/** Zet iedereen aan de kant, met één speler van Alphia vrij aan de bal. */
function alone(m: Match, x: number, z: number) {
  run(m, 0.8);
  m.players.forEach((p, i) => {
    p.x = p.px = -14 + i * 0.7;
    p.z = p.pz = 8.5;
    p.stun = 60;
    p.vx = p.vz = 0;
  });
  const p = m.players[4];
  p.stun = 0;
  p.x = p.px = x;
  p.z = p.pz = z;
  p.face = 0;
  m.takeBall(p);
  m.ball.x = m.ball.px = x + 0.5;
  m.ball.z = m.ball.pz = z;
  return p;
}

describe('gegevens', () => {
  it('geeft elke veldspeler precies 30 punten', () => {
    expect(SQUAD).toHaveLength(7);
    for (const p of SQUAD) {
      expect(Object.values(p.stats).reduce((a, b) => a + b, 0), p.name).toBe(30);
    }
  });

  it('berekent de sterkte uit de echte stand', () => {
    expect(ratingFromPoints(33)).toBeCloseTo(8);
    expect(ratingFromPoints(6)).toBeCloseTo(4.5);
    expect(ratingFromPoints(19)).toBeCloseTo(6.2, 1);
  });

  it('zet elke combinatie van vier spelers in het veld', () => {
    const n = SQUAD.map((p) => p.name);
    for (let a = 0; a < 7; a++)
      for (let b = a + 1; b < 7; b++)
        for (let c = b + 1; c < 7; c++)
          for (let d = c + 1; d < 7; d++) {
            const names = [n[a], n[b], n[c], n[d]];
            expect(lineUp(names).field.map((p) => p.name).sort()).toEqual([...names].sort());
          }
    expect(() => lineUp(['Guido'])).toThrow();
  });
});

describe('wedstrijd', () => {
  it('is herhaalbaar met dezelfde start', () => {
    const a = make(5);
    const b = make(5);
    run(a, 60, robot(3));
    run(b, 60, robot(3));
    expect(a.ball).toEqual(b.ball);
    expect(a.score).toEqual(b.score);
  });

  it('blijft geldig en eindigt altijd, met wisseling van speelhelft', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const m = make(seed, true, seed % 3);
      const bot = robot(seed);
      let steps = 0;
      let goals = 0;
      while (m.phase !== 'end') {
        m.step(bot(m));
        for (const e of m.events.splice(0)) if (e.type === 'goal') goals++;
        for (const p of m.players) {
          const ok = Number.isFinite(p.x + p.z + p.vx + p.vz + p.face + p.energy)
            && Math.abs(p.x) <= HALF_L + 1.5 && Math.abs(p.z) <= HALF_W + 1.5;
          if (!ok) throw new Error(`Speler ${p.name} ongeldig in stap ${steps}, wedstrijd ${seed}`);
        }
        if (!Number.isFinite(m.ball.x + m.ball.y + m.ball.z)) throw new Error(`Bal ongeldig, wedstrijd ${seed}`);
        if (++steps > (HALF_TIME * 2 + 200) / DT) throw new Error(`Wedstrijd ${seed} eindigt niet`);
      }
      expect(m.half).toBe(2);
      expect(m.dir).toEqual([-1, 1]);
      expect(m.score[0] + m.score[1]).toBe(goals);
    }
  });

  it('loopt niet vast als de speler niets doet', () => {
    const m = make(9);
    let steps = 0;
    while (m.phase !== 'end') {
      m.step(IDLE);
      m.events.length = 0;
      if (++steps > (HALF_TIME * 2 + 200) / DT) throw new Error('Wedstrijd eindigt niet');
    }
    expect(m.phase).toBe('end');
  });

  it('geeft een intrap aan de tegenstander als Alphia de bal uitschiet', () => {
    const m = make();
    const p = alone(m, 0, 6);
    m.kick(p, 0, 0, 14, 'loose');
    const e = run(m, 0.6).find((x) => x.type === 'restart');
    expect(e).toMatchObject({ kind: 'intrap', side: 1 });
  });

  it('geeft een doelworp na een schot naast', () => {
    const m = make();
    const p = alone(m, 10, 0);
    m.kick(p, 16, 0, 8, 'shot');
    const e = run(m, 0.8).find((x) => x.type === 'restart');
    expect(e).toMatchObject({ kind: 'doelworp', side: 1 });
  });
});

describe('dribbelen', () => {
  /** Afstand tussen bal en speler tijdens het lopen: gemiddeld, grootst, en hoe vaak hij wisselt. */
  function dribble(m: Match, seconds: number, input: (t: number) => Control) {
    const p = m.players[4];
    const d: number[] = [];
    let touches = 0;
    for (let i = 0; i < seconds / DT; i++) {
      m.step(input(i * DT));
      touches += m.events.splice(0).filter((e) => e.type === 'touch').length;
      if (m.ball.owner !== p.id) throw new Error(`Bal kwijt na ${(i * DT).toFixed(2)} s`);
      d.push(Math.hypot(m.ball.x - p.x, m.ball.z - p.z));
    }
    return { mean: d.reduce((a, b) => a + b, 0) / d.length, max: Math.max(...d), touches, p };
  }

  it('tikt de bal steeds aan; bij sprinten ligt hij duidelijk verder weg', () => {
    const slow = make();
    alone(slow, -12, 0);
    const jog = dribble(slow, 3, () => ({ x: 1, z: 0, a: false, b: false }));
    const fast = make();
    alone(fast, -12, 0);
    const sprint = dribble(fast, 3, () => ({ x: 1, z: 0, a: false, b: false, s: true }));
    expect(jog.touches).toBeGreaterThan(5);
    expect(jog.mean).toBeLessThan(0.6);
    expect(sprint.mean).toBeGreaterThan(jog.mean + 0.2);
    expect(sprint.max).toBeLessThan(1.2);
    expect(sprint.p.x).toBeGreaterThan(jog.p.x + 3);
  });

  it('houdt de bal zonder tegenstander bij scherpe bochten en omkeren', () => {
    for (const s of [false, true]) {
      const m = make();
      alone(m, 0, 0);
      const turns = [[1, 0], [0, -1], [-1, 0], [0, 1], [0, -1]];
      const r = dribble(m, 6, (t) => {
        const [x, z] = turns[Math.floor(t / 0.8) % 5];
        return { x, z, a: false, b: false, s };
      });
      expect(r.max).toBeLessThan(1.8);
    }
  });

  it('loopt niet vast als de bal achter de speler ligt', () => {
    // Speler en bal hielden elkaar hier ooit in evenwicht, waardoor de speler bleef staan.
    for (const back of [0.5, 0.65, 0.75, 0.9, 1.2]) {
      const m = make();
      const p = alone(m, -10, 0);
      m.ball.x = m.ball.px = p.x - back;
      const x = p.x;
      dribble(m, 2, () => ({ x: 1, z: 0, a: false, b: false }));
      expect(p.x - x, `bal ${back} m achter de speler`).toBeGreaterThan(2);
    }
  });

  it('geeft een tegenstander die eerder bij de losse bal is een kans', () => {
    let won = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const m = make(seed, true, 2);
      const p = alone(m, 0, 0);
      p.noTouch = 0;
      m.ball.x = m.ball.px = p.x + 1.1;
      const foe = m.players[7];
      foe.stun = 0;
      foe.x = foe.px = p.x + 1.4;
      foe.z = foe.pz = 0;
      run(m, 0.3, { x: 1, z: 0, a: false, b: false, s: true });
      if (m.ball.owner !== p.id) won++;
    }
    expect(won).toBeGreaterThan(5);
    expect(won).toBeLessThan(38);
  });
});

describe('niveaus', () => {
  it('maakt de computer op Rustig trager dan op Pittig, en Alphia niet', () => {
    const [easy, hard] = [1.5, 0].map((e) => new Match(lineUp(DEFAULT_FOUR), buildOpponent(OPPONENTS[2]), 1, true, e));
    expect(easy.topSpeed(easy.players[7])).toBeLessThan(hard.topSpeed(hard.players[7]));
    expect(easy.reaction(1)).toBeGreaterThan(hard.reaction(1));
    expect(easy.topSpeed(easy.players[2])).toBe(hard.topSpeed(hard.players[2]));
  });
});

describe('besturing', () => {
  it('houdt de ontvanger vast die bij het indrukken van Pass gekozen was', () => {
    const m = make();
    alone(m, 0, 0);
    for (const [id, z] of [[2, -5], [3, 5]]) {
      const q = m.players[id];
      q.x = q.px = 3;
      q.z = q.pz = z;
      q.stun = 0;
    }
    run(m, 0.1, { x: 0.3, z: 0.9, a: false, b: false });
    expect(m.aimTarget).toBe(3);
    run(m, 0.03, { x: 0.3, z: 0.9, a: true, b: false });
    // De duim schiet bij het loslaten de verkeerde kant op.
    run(m, 0.1, { x: 0.3, z: -0.9, a: false, b: false });
    expect(m.controlled).toBe(3);
  });

  it('schiet met knop B in een leeg doel', () => {
    const m = make();
    alone(m, 9, 0);
    run(m, 0.25, { x: 1, z: 0, a: false, b: true });
    expect(m.charge).toBeGreaterThan(0);
    const events = run(m, 1.5, { x: 1, z: 0, a: false, b: false });
    expect(events.find((e) => e.type === 'goal')).toMatchObject({ side: 0, scorer: 4, own: false });
    expect(m.score).toEqual([1, 0]);
  });

  it('passt met een tik op A in de richting van de joystick en bestuurt daarna de ontvanger', () => {
    const m = make();
    const p = alone(m, 0, 0);
    const up = m.players[2];
    const down = m.players[3];
    for (const [q, z] of [[up, -5], [down, 5]] as const) {
      q.x = q.px = 3;
      q.z = q.pz = z;
      q.stun = 0;
    }
    expect(p.id).toBe(m.controlled);
    run(m, 0.05, { x: 0.3, z: 0.9, a: true, b: false });
    run(m, 0.05, { x: 0.3, z: 0.9, a: false, b: false });
    expect(m.ball.kind).toBe('pass');
    expect(m.controlled).toBe(down.id);
    run(m, 1.2);
    expect(m.ball.owner).toBe(down.id);
  });

  it('voert een schot uit dat al voor de balontvangst was gevraagd', () => {
    const m = make();
    const p = alone(m, 4, 0);
    const q = m.players[3];
    q.x = q.px = 9;
    q.z = q.pz = 3;
    q.stun = 0;
    m.passTo(p, q);
    run(m, 0.1, { x: 1, z: 0, a: false, b: true });
    run(m, 0.8, { x: 1, z: 0, a: false, b: false });
    expect(m.stats[0].shots).toBe(1);
  });

  it('wisselt met A naar een andere speler als de tegenstander de bal heeft', () => {
    const m = make();
    run(m, 0.8);
    const o = m.players[9];
    m.takeBall(o);
    m.ball.x = o.x + 0.4;
    m.ball.z = o.z;
    run(m, 0.05);
    const before = m.controlled;
    run(m, 0.05, { x: 0, z: 0, a: true, b: false });
    expect(m.controlled).not.toBe(before);
    expect(m.controlled).toBeLessThan(5);
  });
});
