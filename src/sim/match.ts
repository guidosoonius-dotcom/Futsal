import {
  ACCEL, ACCEL_BALL, AREA_R, BALL_R, BOUNCE, CHARGE_TIME, DT, FOOT, GOAL_H, GOAL_HALF, GRAVITY,
  HALF_L, HALF_TIME, HALF_W, HOLD_TIME, JOG, KICK_REACH, LOSE, LUNGE_SPEED, LUNGE_TIME,
  RESTART_DISTANCE, RESTART_LIMIT, ROLL,
} from './constants.ts';
import type {
  Ball, Control, MatchEvent, Phase, Player, RestartKind, Side, TeamDef, TeamStats,
} from './types.ts';
import { Rng, angleDiff, clamp, hyp, lerp, segDist } from './util.ts';
import { think } from './ai.ts';

const NEUTRAL_KEEPER_FIELD = { speed: 6, shot: 6, technique: 6, defending: 6, stamina: 10 };

export interface Restart {
  kind: RestartKind;
  side: Side;
  x: number;
  z: number;
  taker: number;
  ready: boolean;
  /** Tijd sinds de bal klaarligt. */
  t: number;
}

interface Buffer {
  kind: 'pass' | 'deep' | 'shot';
  power: number;
  t: number;
}

export class Match {
  readonly rng: Rng;
  readonly teams: [TeamDef, TeamDef];
  /** False: de computer speelt ook Alphia, voor balanstests. */
  readonly human: boolean;
  players: Player[] = [];
  ball: Ball;
  phase: Phase = 'kickoff';
  phaseT = 0;
  half: 1 | 2 = 1;
  clock = HALF_TIME;
  /** Aanvalsrichting per team. */
  dir: [number, number] = [1, -1];
  score: [number, number] = [0, 0];
  stats: [TeamStats, TeamStats];
  controlled = 4;
  /** Lading van het schot, 0 tot 1; -1 is niet aan het laden. */
  charge = -1;
  restart: Restart | null = null;
  kickoffSide: Side = 0;
  events: MatchEvent[] = [];
  lastGoal: Extract<MatchEvent, { type: 'goal' }> | null = null;
  time = 0;

  private aHeld = 0;
  private bHeld = 0;
  private aFired = false;
  private bMode: 'none' | 'shoot' | 'press' = 'none';
  private aMode: 'none' | 'pass' | 'switch' = 'none';
  private buffer: Buffer | null = null;
  private lastPass: { from: number; to: number; time: number } | null = null;
  private switchCd = 0;
  /** Teamgenoot die nu de pass krijgt; blijft staan zolang de duim ongeveer dezelfde kant op wijst. */
  aimTarget = -1;
  /** Is de passlijn naar die teamgenoot dicht? */
  aimRisk = false;
  /** Ontvanger die bij het indrukken van de passknop is vastgelegd. */
  private lockTarget = -1;
  /** Richting van de duim tijdens de pass; tot die verandert loopt de ontvanger zelf naar de bal. */
  private stickAtPass: number | null = null;
  /** Wie de eerste helft aftrapt; de ander doet dat na rust. */
  private readonly firstKickoff: Side;

  /** Hoeveel de tegenstander zich tegen een mens inhoudt: 0 is op volle sterkte. */
  readonly ease: number;

  constructor(home: TeamDef, away: TeamDef, seed = 1, human = true, ease = 0.8) {
    this.rng = new Rng(seed);
    this.teams = [home, away];
    this.human = human;
    this.ease = human ? ease : 0;
    const empty = (): TeamStats => ({
      shots: 0, onTarget: 0, saves: 0, passes: 0, passesOk: 0, tackles: 0, possession: 0,
    });
    this.stats = [empty(), empty()];
    for (const side of [0, 1] as Side[]) {
      const t = this.teams[side];
      for (let role = 0; role < 5; role++) {
        const def = role === 0 ? null : t.field[role - 1];
        this.players.push({
          id: this.players.length, side, role,
          name: def ? def.name : t.keeper.name,
          stats: def ? def.stats : NEUTRAL_KEEPER_FIELD,
          keeper: def ? null : t.keeper.stats,
          x: 0, z: 0, vx: 0, vz: 0, px: 0, pz: 0, face: 0, energy: 1, wx: 0, wz: 0, sprint: false,
          noTouch: 0, stun: 0, lunge: 0, lungeX: 0, lungeZ: 0, tackleCd: 0, think: 0, kickAnim: 0,
          dive: 0, diveDir: 0, run: 0, nextRun: this.rng.range(1, 4), tx: 0, tz: 0, goals: 0, from: -1,
        });
      }
    }
    this.ball = {
      x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: BALL_R, pz: 0, owner: -1, held: false,
      kind: 'loose', target: -1, lastTouch: -1, shooter: -1, passer: -1, tried: 0, age: 0, touchT: 0, spell: 0,
    };
    this.kickoffSide = this.rng.chance(0.5) ? 0 : 1;
    this.firstKickoff = this.kickoffSide;
    this.setupKickoff();
  }

  // --- Vragen over de stand van zaken -------------------------------------------------

  /** Positie langs de aanvalsrichting van een team: -20 eigen doel, 20 dat van de ander. */
  u(side: Side, x: number): number {
    return x * this.dir[side];
  }

  goalX(side: Side): number {
    return this.dir[side] * HALF_L;
  }

  owner(): Player | null {
    return this.ball.owner >= 0 ? this.players[this.ball.owner] : null;
  }

  /** Heeft dit team de bal, of is die naar een teamgenoot onderweg? */
  attacking(side: Side): boolean {
    const o = this.owner();
    if (o) return o.side === side;
    const b = this.ball;
    if (b.target >= 0) return this.players[b.target].side === side;
    if (this.phase === 'restart' && this.restart) return this.restart.side === side;
    return b.lastTouch >= 0 && b.kind === 'shot' && this.players[b.lastTouch].side === side;
  }

  /** Zoals `ease`, maar alleen voor de ploeg van de computer. */
  slack(side: Side): number {
    return side === 1 ? this.ease : 0;
  }

  topSpeed(p: Player): number {
    let v = (5.1 + 0.2 * p.stats.speed) * (1 - 0.08 * this.slack(p.side));
    if (p.energy < 0.3) v *= lerp(0.78, 1, p.energy / 0.3);
    if (this.ball.owner === p.id) v *= 0.88;
    return v;
  }

  nearest(x: number, z: number, side: Side, skipKeeper = true, except = -1): Player | null {
    let best: Player | null = null;
    let bd = Infinity;
    for (const p of this.players) {
      if (p.side !== side || (skipKeeper && p.role === 0) || p.id === except) continue;
      const d = hyp(p.x - x, p.z - z) + p.stun * 4;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  }

  /** Vrije ruimte rond een passlijn: kleinste afstand van een tegenstander tot die lijn. */
  laneClear(side: Side, ax: number, az: number, bx: number, bz: number): number {
    let m = 6;
    for (const o of this.players) {
      if (o.side === side) continue;
      const s = segDist(o.x, o.z, ax, az, bx, bz);
      if (s.t < 0.04) continue;
      // Verder op de lijn heeft een verdediger meer tijd om erbij te komen.
      m = Math.min(m, s.d - s.t * 0.5);
    }
    return m;
  }

  /** Eerste punt waar deze speler een losse bal kan bereiken. */
  intercept(p: Player): { x: number; z: number; t: number } {
    const b = this.ball;
    const v = hyp(b.vx, b.vz);
    const top = this.topSpeed(p);
    let x = b.x;
    let z = b.z;
    for (let t = 0.05; t < 2.4; t += 0.08) {
      const tt = Math.min(t, v / ROLL);
      const s = v > 0.01 ? (v * tt - 0.5 * ROLL * tt * tt) / v : 0;
      x = clamp(b.x + b.vx * s, -HALF_L, HALF_L);
      z = clamp(b.z + b.vz * s, -HALF_W, HALF_W);
      if (hyp(x - p.x, z - p.z) < top * t + 0.35) return { x, z, t };
    }
    return { x, z, t: 2.4 };
  }

  /** Ligt de bal dicht genoeg bij de voet om te passen of te schieten? */
  canKick(p: Player): boolean {
    const b = this.ball;
    return b.owner === p.id && (b.held || hyp(b.x - p.x, b.z - p.z) < KICK_REACH);
  }

  private updateAim(input: Control) {
    const o = this.owner();
    if (!o || o.side !== 0) {
      this.aimTarget = -1;
      return;
    }
    const t = this.pickTarget(o, ...this.aim(o, input), this.aimTarget);
    this.aimTarget = t ? t.id : -1;
    this.aimRisk = !!t && this.laneClear(0, this.ball.x, this.ball.z, t.x, t.z) < 0.5;
  }

  // --- Acties ------------------------------------------------------------------------

  private aim(p: Player, input: Control): [number, number] {
    const m = hyp(input.x, input.z);
    return m > 0.25 ? [input.x / m, input.z / m] : [Math.cos(p.face), Math.sin(p.face)];
  }

  pickTarget(p: Player, ax: number, az: number, keep = -1): Player | null {
    const dir = Math.atan2(az, ax);
    let best: Player | null = null;
    let bs = Infinity;
    for (const q of this.players) {
      if (q.side !== p.side || q.id === p.id) continue;
      if (q.role === 0 && this.phase === 'restart') continue;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = hyp(dx, dz);
      if (d < 1) continue;
      const off = Math.abs(angleDiff(dir, Math.atan2(dz, dx)));
      if (off > 1.35) continue;
      // Binnen 35 graden telt vooral de vrije lijn, daarbuiten vooral de richting.
      let s = off / 0.61 + Math.abs(d - 7) / 22;
      if (off > 0.61) s += 2;
      s -= clamp(this.laneClear(p.side, p.x, p.z, q.x, q.z), 0, 2) * 0.25;
      if (q.role === 0) s += 0.8;
      if (q.id === keep) s -= 0.35;
      if (s < bs) {
        bs = s;
        best = q;
      }
    }
    return best;
  }

  kick(p: Player, vx: number, vy: number, vz: number, kind: Ball['kind'], target = -1) {
    const b = this.ball;
    b.owner = -1;
    b.held = false;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.y = Math.max(b.y, BALL_R);
    b.kind = kind;
    b.target = target;
    b.lastTouch = p.id;
    b.shooter = kind === 'shot' ? p.id : -1;
    b.passer = kind === 'pass' ? p.id : -1;
    b.tried = 1 << p.id;
    b.age = 0;
    p.noTouch = 0.35;
    p.kickAnim = 0.25;
    p.face = Math.atan2(vz, vx);
    this.charge = -1;
    if (this.phase === 'restart') {
      this.phase = 'play';
      this.restart = null;
    }
    this.events.push({ type: 'kick', power: clamp(hyp(vx, vz) / 24, 0.2, 1) });
  }

  passTo(p: Player, q: Player, deep = false) {
    const b = this.ball;
    const goalDir = this.dir[p.side];
    let tx = q.x + q.vx * 0.35;
    let tz = q.z + q.vz * 0.35;
    if (deep) {
      tx = clamp(tx + goalDir * 4, -HALF_L + 1.5, HALF_L - 1.5);
      tz *= 0.92;
    }
    tz = clamp(tz, -HALF_W + 0.5, HALF_W - 0.5);
    const arrive = deep ? 8.5 : 6.5;
    const d0 = hyp(tx - b.x, tz - b.z);
    // Nogmaals richten met de echte reistijd.
    const v0 = Math.sqrt(arrive * arrive + 2 * ROLL * d0);
    const t = d0 / ((v0 + arrive) / 2);
    if (!deep) {
      tx = clamp(q.x + q.vx * t * 0.75, -HALF_L + 0.8, HALF_L - 0.8);
      tz = clamp(q.z + q.vz * t * 0.75, -HALF_W + 0.5, HALF_W - 0.5);
    }
    const d = hyp(tx - b.x, tz - b.z);
    const v = Math.min(Math.sqrt(arrive * arrive + 2 * ROLL * d), 19);
    const skill = p.keeper ? p.keeper.throwing : p.stats.technique;
    const help = this.human && p.side === 0 ? 0.5 : 1 + 0.4 * this.slack(p.side);
    const err = this.rng.gauss((((8 - 0.7 * skill) / 2) * help * Math.PI) / 180);
    const a = Math.atan2(tz - b.z, tx - b.x) + err;
    this.stats[p.side].passes++;
    this.lastPass = { from: p.id, to: q.id, time: this.time };
    this.kick(p, Math.cos(a) * v, 0, Math.sin(a) * v, 'pass', q.id);
    if (this.human && p.side === 0) this.setControlled(q.id);
  }

  /** Pass in de richting; zonder ontvanger gaat de bal de ruimte in. */
  passDir(p: Player, ax: number, az: number, deep: boolean) {
    const q = this.pickTarget(p, ax, az);
    if (q) this.passTo(p, q, deep);
    else this.kick(p, ax * 11, 0, az * 11, 'loose');
  }

  /** aimZ is de gewenste hoogte langs de doellijn, power loopt van 0 tot 1. */
  shoot(p: Player, aimZ: number, power: number) {
    const b = this.ball;
    const gx = this.goalX(p.side);
    const d = hyp(gx - b.x, aimZ - b.z);
    const speed = (14 + p.stats.shot) * lerp(0.62, 1, power);
    const press = this.nearest(p.x, p.z, p.side === 0 ? 1 : 0);
    const pressed = press && hyp(press.x - p.x, press.z - p.z) < 1.3 ? 1.3 : 1;
    const moving = 1 + 0.25 * (hyp(p.vx, p.vz) / 7);
    const sigma = ((9 - 0.7 * p.stats.shot) / 2.2) * (Math.PI / 180) * moving * pressed * (this.human && p.side === 0 ? 0.85 : 1 + 0.35 * this.slack(p.side));
    const a = Math.atan2(aimZ - b.z, gx - b.x) + this.rng.gauss(sigma);
    const t = d / speed;
    const h = 0.15 + power * power * 1.35 + this.rng.gauss(0.16 * moving * pressed);
    const vy = Math.max(0, (h - BALL_R) / t + 0.5 * GRAVITY * t);
    this.stats[p.side].shots++;
    this.kick(p, Math.cos(a) * speed, h < 0.3 ? 0 : vy, Math.sin(a) * speed, 'shot');
  }

  /** Stick naar een hoek, of anders weg van de keeper. */
  userAimZ(p: Player, input: Control): number {
    const m = hyp(input.x, input.z);
    if (m > 0.3 && Math.abs(input.z / m) > 0.22) return clamp((input.z / m) * 1.7, -1.25, 1.25);
    const k = this.players[p.side === 0 ? 5 : 0];
    return k.z > 0.05 ? -1.05 : k.z < -0.05 ? 1.05 : p.z > 0 ? -1.05 : 1.05;
  }

  startLunge(p: Player, dx: number, dz: number) {
    if (p.tackleCd > 0 || p.stun > 0 || p.lunge > 0) return;
    const l = hyp(dx, dz) || 1;
    p.lunge = LUNGE_TIME;
    p.lungeX = dx / l;
    p.lungeZ = dz / l;
    p.tackleCd = 0.75;
  }

  takeBall(p: Player, held = false) {
    const b = this.ball;
    const prev = b.lastTouch;
    if (b.kind === 'pass' && b.passer >= 0 && this.players[b.passer].side === p.side) {
      this.stats[p.side].passesOk++;
    }
    if (prev >= 0 && this.players[prev].side !== p.side) {
      this.lastPass = null;
      b.spell = 0;
    }
    p.from = b.passer;
    b.owner = p.id;
    b.held = held;
    b.kind = 'loose';
    b.target = -1;
    b.lastTouch = p.id;
    b.shooter = -1;
    b.passer = -1;
    // Aanname: de bal valt dood bij de voet, maar blijft een losse bal.
    b.vx = p.vx * 0.7;
    b.vz = p.vz * 0.7;
    b.vy = 0;
    b.touchT = 0.1;
    p.think = Math.max(p.think, this.reaction(p.side) + this.rng.range(0.3, 0.9));
    // Eerst vooruit kijken, niet teruglopen naar de oude plek.
    p.tx = p.x + this.dir[p.side] * 4;
    p.tz = p.z * 0.75;
    // Even rust bij de aanname, zodat je niet meteen getackeld wordt.
    p.noTouch = 0.35;
    if (this.human && p.side === 0) this.setControlled(p.id);
  }

  /** Denktijd van de computer; teamgenoten van de speler zijn altijd bij de les. */
  reaction(side: Side): number {
    if (this.human && side === 0) return 0.2;
    return clamp(lerp(0.45, 0.2, (this.teams[side].rating - 4.5) / 3.5), 0.15, 0.55) + 0.25 * this.slack(side);
  }

  private setControlled(id: number) {
    if (this.controlled !== id) {
      this.controlled = id;
      this.switchCd = 0.8;
    }
  }

  // --- Spelhervattingen ---------------------------------------------------------------

  private setupKickoff() {
    const spots = [[-18.4, 0], [-11, 0], [-6.5, -6], [-6.5, 6], [-5, 0]];
    for (const p of this.players) {
      const d = this.dir[p.side];
      const kicking = p.side === this.kickoffSide;
      let [u, v] = spots[p.role];
      if (kicking && p.role === 4) u = -0.5;
      if (kicking && (p.role === 2 || p.role === 3)) u = -2;
      p.x = p.px = u * d;
      p.z = p.pz = v;
      p.vx = p.vz = 0;
      p.face = d > 0 ? 0 : Math.PI;
      p.stun = p.lunge = p.noTouch = p.dive = p.run = 0;
      p.tx = p.x;
      p.tz = p.z;
      p.energy = Math.min(1, p.energy + 0.25);
    }
    const taker = this.players[this.kickoffSide * 5 + 4];
    const b = this.ball;
    Object.assign(b, {
      x: 0, y: BALL_R, z: 0, vx: 0, vy: 0, vz: 0, px: 0, py: BALL_R, pz: 0,
      owner: taker.id, held: false, kind: 'loose', target: -1, lastTouch: taker.id,
      shooter: -1, passer: -1, tried: 0, age: 0, touchT: 0, spell: 0,
    });
    this.lastPass = null;
    this.aimTarget = this.lockTarget = -1;
    this.stickAtPass = null;
    this.restart = null;
    this.buffer = null;
    this.charge = -1;
    this.phase = 'kickoff';
    this.phaseT = 0;
    taker.think = 0.3;
    this.controlled = 4;
  }

  private ballOut(kind: RestartKind, side: Side, x: number, z: number) {
    this.restart = { kind, side, x, z, taker: -1, ready: false, t: 0 };
    this.phase = 'out';
    this.phaseT = 0;
    this.ball.owner = -1;
    this.ball.target = -1;
    this.charge = -1;
    this.buffer = null;
    this.events.push({ type: 'restart', kind, side });
  }

  private beginRestart() {
    const r = this.restart!;
    const b = this.ball;
    const taker = r.kind === 'doelworp'
      ? this.players[r.side * 5]
      : this.nearest(r.x, r.z, r.side)!;
    r.taker = taker.id;
    r.ready = false;
    r.t = 0;
    this.phase = 'restart';
    this.phaseT = 0;
    Object.assign(b, {
      x: r.x, z: r.z, y: BALL_R, vx: 0, vy: 0, vz: 0, px: r.x, pz: r.z, py: BALL_R,
      owner: -1, held: true, kind: 'loose', target: -1, shooter: -1, passer: -1,
      lastTouch: taker.id, tried: 0,
    });
    if (this.human && r.side === 0) this.setControlled(taker.id);
  }

  private stepRestart() {
    const r = this.restart!;
    const p = this.players[r.taker];
    if (!r.ready) {
      // Nemer staat net achter de bal.
      const sx = r.x - Math.sign(r.x) * (r.kind === 'intrap' ? 0 : -0.3);
      const sz = r.z + Math.sign(r.z || 1) * (r.kind === 'doelworp' ? 0 : 0.4);
      const dx = sx - p.x;
      const dz = sz - p.z;
      const d = hyp(dx, dz);
      const v = Math.max(7, d / Math.max(0.1, 1.3 - this.phaseT));
      const s = Math.min(1, (v * DT) / (d || 1));
      p.x += dx * s;
      p.z += dz * s;
      p.vx = d > 0.1 ? (dx / d) * 6 : 0;
      p.vz = d > 0.1 ? (dz / d) * 6 : 0;
      if (d < 0.15) {
        r.ready = true;
        this.ball.owner = p.id;
        this.ball.held = true;
        p.think = this.rng.range(0.5, 1.1);
        p.face = Math.atan2(-r.z, this.dir[p.side] * 3);
      }
      return;
    }
    r.t += DT;
    const user = this.human && p.side === 0;
    if (r.t > RESTART_LIMIT && user) this.passDir(p, Math.cos(p.face), Math.sin(p.face), false);
  }

  // --- Eén stap van 1/60 seconde ------------------------------------------------------

  step(input: Control) {
    const b = this.ball;
    this.time += DT;
    this.phaseT += DT;
    for (const p of this.players) {
      p.px = p.x;
      p.pz = p.z;
      p.noTouch = Math.max(0, p.noTouch - DT);
      p.stun = Math.max(0, p.stun - DT);
      p.tackleCd = Math.max(0, p.tackleCd - DT);
      p.kickAnim = Math.max(0, p.kickAnim - DT);
      p.dive = Math.max(0, p.dive - DT);
      p.think -= DT;
      p.wx = p.wz = 0;
      p.sprint = false;
    }
    b.px = b.x;
    b.py = b.y;
    b.pz = b.z;
    this.switchCd = Math.max(0, this.switchCd - DT);

    switch (this.phase) {
      case 'kickoff':
        if (this.phaseT > 0.7) {
          this.phase = 'play';
          this.events.push({ type: 'whistle' });
        }
        this.readButtons(input, false);
        this.moveBall();
        return;
      case 'goal':
        this.stepLooseBall(false);
        if (this.phaseT > 2.6 || (this.phaseT > 0.9 && this.human && (input.a || input.b))) {
          this.setupKickoff();
        }
        this.readButtons(input, false);
        this.movePlayers();
        return;
      case 'half':
        if (this.phaseT > 3) {
          this.half = 2;
          this.clock = HALF_TIME;
          this.dir = [-1, 1];
          for (const p of this.players) p.energy = 1;
          this.kickoffSide = this.firstKickoff === 0 ? 1 : 0;
          this.setupKickoff();
        }
        return;
      case 'end':
        this.movePlayers();
        this.stepLooseBall(false);
        return;
      case 'out':
        if (this.phaseT > 0.45) this.beginRestart();
        break;
      case 'restart':
        this.stepRestart();
        break;
    }

    think(this);
    if (this.human) this.applyUser(input);
    this.movePlayers();
    this.moveBall();
    if (this.human) this.autoSwitch();
    this.tickClock();
  }

  private tickClock() {
    if (this.phase !== 'play' && this.phase !== 'out' && this.phase !== 'restart') return;
    const o = this.owner();
    if (o) this.stats[o.side].possession += DT;
    this.clock = Math.max(0, this.clock - DT);
    if (this.clock > 0) return;
    // Een schot dat al onderweg is mag nog binnenvallen.
    if (this.phase === 'play' && this.ball.kind === 'shot' && this.ball.age < 1.2) return;
    this.events.push({ type: 'buzzer' });
    this.phase = this.half === 1 ? 'half' : 'end';
    this.phaseT = 0;
    this.charge = -1;
    this.buffer = null;
  }

  // --- Speler aan de knoppen ----------------------------------------------------------

  /** Houdt bij hoe lang de knoppen zijn ingedrukt; geeft de randen terug. */
  private readButtons(input: Control, live: boolean) {
    const aDown = input.a && this.aHeld === 0;
    const aUp = !input.a && this.aHeld > 0;
    const bDown = input.b && this.bHeld === 0;
    const bUp = !input.b && this.bHeld > 0;
    const aWas = this.aHeld;
    const bWas = this.bHeld;
    this.aHeld = input.a ? this.aHeld + DT : 0;
    this.bHeld = input.b ? this.bHeld + DT : 0;
    if (!live) {
      this.aMode = this.bMode = 'none';
      this.charge = -1;
    }
    return { aDown, aUp, bDown, bUp, aWas, bWas };
  }

  private applyUser(input: Control) {
    const e = this.readButtons(input, true);
    const p = this.players[this.controlled];
    const b = this.ball;
    this.updateAim(input);
    const owns = b.owner === p.id;
    const attack = this.attacking(0);
    const mag = Math.min(1, hyp(input.x, input.z));
    const mine = this.restart && this.restart.taker === p.id;

    if (e.aDown) {
      this.aFired = false;
      this.aMode = attack ? 'pass' : 'switch';
      // De ontvanger ligt vast op het moment dat je drukt, niet pas bij het loslaten.
      this.lockTarget = owns ? this.aimTarget : -1;
      if (this.aMode === 'switch') this.switchPlayer();
    }
    if (e.bDown) this.bMode = attack ? 'shoot' : 'press';
    // Balbezit gewisseld terwijl de knop ingedrukt was: de oude bedoeling vervalt.
    if (this.aMode === 'pass' && !attack) this.aMode = 'none';
    if (this.bMode === 'shoot' && !attack) {
      this.bMode = 'none';
      this.charge = -1;
    }
    if (this.bMode === 'press' && owns) this.bMode = 'none';

    // Lopen
    if (!mine && p.stun <= 0 && p.lunge <= 0) {
      let wx = input.x;
      let wz = input.z;
      let sprint = !!input.s && mag > 0.5;
      if (!owns && b.owner < 0 && b.target === p.id && this.phase === 'play') {
        // Hulp bij het aannemen: de ontvanger loopt zelf naar de bal, tot je duim echt iets anders wil.
        const now = mag > 0.25 ? Math.atan2(input.z, input.x) : null;
        if (this.stickAtPass !== null && (now === null || Math.abs(angleDiff(this.stickAtPass, now)) > 0.7)) {
          this.stickAtPass = null;
        }
        const i = this.intercept(p);
        const dx = i.x - p.x;
        const dz = i.z - p.z;
        const d = hyp(dx, dz);
        const pull = d > 0.25 ? 1 : d * 4;
        const k = mag > 0.25 && this.stickAtPass === null ? 0.7 : 1;
        wx = lerp(input.x, (dx / (d || 1)) * pull, k);
        wz = lerp(input.z, (dz / (d || 1)) * pull, k);
        sprint = d > 1.5;
      } else if (this.bMode === 'press' && this.bHeld > 0.16) {
        // Druk zetten: blijf vanzelf tussen de bal en het eigen doel.
        const gx = -this.goalX(0);
        const l = hyp(gx - b.x, b.z) || 1;
        const px = b.x + ((gx - b.x) / l) * 0.9;
        const pz = b.z + (-b.z / l) * 0.9;
        const d = hyp(px - p.x, pz - p.z);
        const k = mag > 0.25 ? 0.6 : 1;
        wx = lerp(input.x, (px - p.x) / Math.max(d, 0.6), k);
        wz = lerp(input.z, (pz - p.z) / Math.max(d, 0.6), k);
        sprint = d > 1;
      }
      const l = hyp(wx, wz);
      p.wx = l > 1 ? wx / l : wx;
      p.wz = l > 1 ? wz / l : wz;
      p.sprint = sprint;
      if (this.charge >= 0 && owns) {
        p.wx *= 0.8;
        p.wz *= 0.8;
        p.sprint = false;
      }
    } else if (mine && this.restart?.ready && mag > 0.25) {
      p.face = Math.atan2(input.z, input.x);
    }

    // Knop A: pass
    if (this.aMode === 'pass' && !this.aFired) {
      const deep = e.aWas >= HOLD_TIME;
      const fire = e.aUp || this.aHeld > 0.45;
      if (fire) {
        this.aFired = true;
        if (this.canKick(p)) this.userPass(p, input, deep || this.aHeld > 0.45);
        else this.buffer = { kind: deep || this.aHeld > 0.45 ? 'deep' : 'pass', power: 0, t: 0.8 };
      }
    }
    if (e.aUp) this.aMode = 'none';

    // Knop B: schot of verdedigen
    if (this.bMode === 'shoot') {
      this.charge = clamp(this.bHeld / CHARGE_TIME, 0, 1);
      if (e.bUp) {
        const power = clamp(e.bWas / CHARGE_TIME, 0, 1);
        this.charge = -1;
        this.bMode = 'none';
        if (this.canKick(p)) this.userShot(p, input, power);
        else this.buffer = { kind: 'shot', power, t: 0.8 };
      }
    } else if (this.bMode === 'press') {
      const o = this.owner();
      const foe = o && o.side === 1 && !b.held ? o : null;
      const reach = foe ? hyp(b.x - p.x, b.z - p.z) : 99;
      if (e.bUp && e.bWas <= 0.16) {
        // Korte tik: tackle, met hulp richting de bal als die dichtbij is.
        if (reach < 2.6) this.startLunge(p, b.x - p.x, b.z - p.z);
        else this.startLunge(p, Math.cos(p.face), Math.sin(p.face));
      } else if (this.bHeld > 0.16 && reach < 1.05 && p.tackleCd <= 0) {
        // Bij vasthouden kiest de speler zelf een rustig moment om toe te happen.
        this.startLunge(p, b.x - p.x, b.z - p.z);
        p.tackleCd = 1.1;
      }
      if (e.bUp) this.bMode = 'none';
    }

    // Voorinvoer: uitvoeren zodra de bal er is
    if (this.buffer) {
      this.buffer.t -= DT;
      const q = this.players[this.controlled];
      if (q.side === 0 && this.canKick(q)) {
        const f = this.buffer;
        this.buffer = null;
        if (f.kind === 'shot') this.userShot(q, input, f.power);
        else this.userPass(q, input, f.kind === 'deep');
      } else if (this.buffer.t <= 0 || !attack) this.buffer = null;
    }
  }

  private userPass(p: Player, input: Control, deep: boolean) {
    const q = this.lockTarget >= 0 && this.lockTarget !== p.id ? this.players[this.lockTarget] : null;
    this.lockTarget = -1;
    this.stickAtPass = hyp(input.x, input.z) > 0.25 ? Math.atan2(input.z, input.x) : null;
    if (q) this.passTo(p, q, deep);
    else this.passDir(p, ...this.aim(p, input), deep);
  }

  private userShot(p: Player, input: Control, power: number) {
    // Vanuit een hervatting of de handen van de keeper is een schot een harde pass.
    if (this.ball.held) this.passDir(p, ...this.aim(p, input), true);
    else this.shoot(p, this.userAimZ(p, input), power);
  }

  private switchPlayer() {
    const b = this.ball;
    const gx = -this.goalX(0);
    let best: Player | null = null;
    let bs = Infinity;
    for (const p of this.players) {
      if (p.side !== 0 || p.role === 0 || p.id === this.controlled) continue;
      // Liever iemand tussen de bal en het eigen doel.
      const behind = Math.abs(p.x - gx) > Math.abs(b.x - gx) + 0.5 ? 2.5 : 0;
      const s = hyp(p.x - b.x, p.z - b.z) + behind + p.stun * 4;
      if (s < bs) {
        bs = s;
        best = p;
      }
    }
    if (best) this.setControlled(best.id);
  }

  private autoSwitch() {
    const b = this.ball;
    const o = this.owner();
    if (o && o.side === 0) {
      this.setControlled(o.id);
      return;
    }
    if (this.phase !== 'play' || this.switchCd > 0 || (b.target >= 0 && b.target < 5)) return;
    const p = this.players[this.controlled];
    const n = this.nearest(b.x, b.z, 0);
    if (!n || n === p) return;
    const dp = hyp(p.x - b.x, p.z - b.z) + p.stun * 4;
    const dn = hyp(n.x - b.x, n.z - b.z);
    const margin = b.owner < 0 ? 1.5 : 4;
    if (p.role === 0 || dp > dn + margin) this.setControlled(n.id);
  }

  // --- Beweging -----------------------------------------------------------------------

  private movePlayers() {
    const b = this.ball;
    for (const p of this.players) {
      if (this.phase === 'restart' && this.restart?.taker === p.id) {
        p.vx = p.vz = 0;
        continue;
      }
      let tvx = 0;
      let tvz = 0;
      let accel = b.owner === p.id ? ACCEL_BALL : ACCEL;
      if (p.lunge > 0) {
        p.lunge -= DT;
        tvx = p.lungeX * LUNGE_SPEED;
        tvz = p.lungeZ * LUNGE_SPEED;
        accel = 90;
        this.resolveLunge(p);
        if (p.lunge <= 0) p.stun = Math.max(p.stun, 0.28);
      } else if (p.dive > 0) {
        tvz = p.diveDir;
        accel = 70;
      } else if (p.stun <= 0) {
        const top = this.topSpeed(p);
        const v = p.sprint ? top : top * JOG;
        tvx = p.wx * v;
        tvz = p.wz * v;
        if (b.owner === p.id && !b.held) {
          // Hoe verder de bal ligt, hoe meer de dribbelaar eerst naar zijn bal loopt.
          const dx = b.x - p.x;
          const dz = b.z - p.z;
          const d = hyp(dx, dz) || 1;
          // Buiten bereik van de voet gaat de bal altijd voor, anders blijven speler en bal
          // elkaar in evenwicht houden als de bal achter hem ligt.
          const w = clamp((d - 0.5) / 0.3, 0, 0.92);
          // Loopt de bal weg, dan zet hij even aan; zonder bal aan de voet kan hij harder.
          const chase = Math.min(
            top * (d > 0.9 ? 1.12 : 1),
            Math.max(hyp(tvx, tvz), hyp(b.vx, b.vz) + 1.2 + Math.max(0, d - 0.6) * 4),
          );
          tvx = lerp(tvx, (dx / d) * chase, w);
          tvz = lerp(tvz, (dz / d) * chase, w);
        }
      }
      const dvx = tvx - p.vx;
      const dvz = tvz - p.vz;
      const dv = hyp(dvx, dvz);
      const k = dv > accel * DT ? (accel * DT) / dv : 1;
      p.vx += dvx * k;
      p.vz += dvz * k;
      p.x += p.vx * DT;
      p.z += p.vz * DT;

      const running = p.sprint && hyp(p.vx, p.vz) > 3;
      const drain = 1 / (6 + 0.9 * p.stats.stamina);
      p.energy = clamp(p.energy + (running ? -drain : 0.07) * DT, 0, 1);

      if (hyp(p.vx, p.vz) > 0.6 && p.dive <= 0) {
        const want = Math.atan2(p.vz, p.vx);
        p.face += clamp(angleDiff(p.face, want), -14 * DT, 14 * DT);
      } else if (b.owner !== p.id && this.phase === 'play') {
        const want = Math.atan2(b.z - p.z, b.x - p.x);
        p.face += clamp(angleDiff(p.face, want), -8 * DT, 8 * DT);
      }
      const owns = b.owner === p.id && !b.held;
      const mx = owns ? HALF_L - 0.25 : HALF_L + 0.8;
      const mz = owns ? HALF_W - 0.3 : HALF_W + 0.6;
      p.x = clamp(p.x, -mx, mx);
      p.z = clamp(p.z, -mz, mz);
    }
    // Spelers duwen elkaar uit elkaar.
    for (let i = 0; i < 10; i++) {
      for (let j = i + 1; j < 10; j++) {
        const p = this.players[i];
        const q = this.players[j];
        const dx = q.x - p.x;
        const dz = q.z - p.z;
        const d = hyp(dx, dz);
        const min = 0.62;
        if (d >= min || d < 1e-6) continue;
        const push = (min - d) / 2 / d;
        p.x -= dx * push;
        p.z -= dz * push;
        q.x += dx * push;
        q.z += dz * push;
      }
    }
    // Afstand houden bij een spelhervatting.
    const r = this.restart;
    if (r && this.phase === 'restart') {
      for (const p of this.players) {
        if (p.side === r.side || p.role === 0) continue;
        const dx = p.x - r.x;
        const dz = p.z - r.z;
        const d = hyp(dx, dz) || 1;
        if (d < RESTART_DISTANCE) {
          const s = Math.min(8 * DT, RESTART_DISTANCE - d);
          p.x += (dx / d) * s;
          p.z += (dz / d) * s;
        }
      }
    }
  }

  /** Sliding of uitval: kans op balverovering hangt af van beide spelers en de hoek. */
  private resolveLunge(p: Player) {
    const b = this.ball;
    const o = this.owner();
    if (this.phase !== 'play' || !o || o.side === p.side || b.held || o.noTouch > 0) return;
    if (hyp(b.x - p.x, b.z - p.z) > 0.8) return;
    p.lunge = 0;
    let chance = 0.42 + 0.05 * (p.stats.defending - o.stats.technique);
    // Ligt de bal los van de voet, dan is dit het goede moment.
    if (hyp(b.x - o.x, b.z - o.z) > 0.75) chance += 0.2;
    // Van achteren is het lastiger.
    const from = Math.abs(angleDiff(o.face, Math.atan2(p.z - o.z, p.x - o.x)));
    if (from > 2) chance *= 0.6;
    chance *= 1 - 0.3 * this.slack(p.side);
    const won = this.rng.chance(clamp(chance, 0.15, 0.88));
    this.events.push({ type: 'tackle', player: p.id, won });
    if (won) this.steal(p, o, 0.7);
    else p.stun = this.human && p.side === 0 ? 0.4 : 0.6;
  }

  /** Bal afgepakt: soms schoon, soms alleen weggetikt. */
  private steal(p: Player, o: Player, clean: number) {
    const b = this.ball;
    this.stats[p.side].tackles++;
    o.noTouch = 0.45;
    o.stun = Math.max(o.stun, 0.22);
    // Wie de bal kwijt is, kan hem niet meteen terugpakken.
    o.tackleCd = Math.max(o.tackleCd, 1.4);
    if (this.rng.chance(clean)) {
      this.takeBall(p);
      p.noTouch = 0.8;
      return;
    }
    const a = Math.atan2(b.z - o.z, b.x - o.x) + this.rng.range(-0.9, 0.9);
    b.owner = -1;
    b.kind = 'loose';
    b.target = -1;
    b.vx = Math.cos(a) * 4.5;
    b.vz = Math.sin(a) * 4.5;
    b.lastTouch = p.id;
    b.tried = 0;
    b.age = 0;
    p.noTouch = 0.12;
  }

  private moveBall() {
    const b = this.ball;
    const o = this.owner();
    if (!o) {
      if (this.phase !== 'restart') this.stepLooseBall(this.phase === 'play');
      return;
    }
    if (!b.held && this.phase === 'play') {
      this.dribble(o);
      return;
    }
    if (this.phase === 'restart' && this.restart!.kind !== 'doelworp') {
      b.x = this.restart!.x;
      b.z = this.restart!.z;
      b.y = BALL_R;
    } else {
      const reach = b.held ? 0.32 : 0.45;
      b.x = lerp(b.x, o.x + Math.cos(o.face) * reach, 0.45);
      b.z = lerp(b.z, o.z + Math.sin(o.face) * reach, 0.45);
      b.y = lerp(b.y, b.held ? 0.95 : BALL_R, 0.4);
    }
    b.vx = b.vy = b.vz = 0;
  }

  /**
   * De bal rolt vrij en wordt om de paar passen aangetikt. Rustig lopen geeft korte
   * tikjes, sprinten lange: dan is hij verder weg en makkelijker af te pakken.
   */
  private dribble(o: Player) {
    const b = this.ball;
    b.age += DT;
    b.spell += DT;
    b.touchT -= DT;
    b.x += b.vx * DT;
    b.z += b.vz * DT;
    b.y = Math.max(BALL_R, b.y - 4 * DT);
    const v = hyp(b.vx, b.vz);
    if (v > 0) {
      const k = Math.max(0, v - ROLL * DT) / v;
      b.vx *= k;
      b.vz *= k;
    }
    const d = hyp(b.x - o.x, b.z - o.z);
    if (d > LOSE) {
      b.owner = -1;
      b.kind = 'loose';
      b.tried = 0;
      b.age = 0;
      return;
    }
    const want = hyp(o.wx, o.wz);
    if (d < FOOT && b.y < 0.6 && o.stun <= 0) {
      if (want < 0.15) {
        // Voet op de bal.
        const tx = o.x + Math.cos(o.face) * 0.42;
        const tz = o.z + Math.sin(o.face) * 0.42;
        const k = 7;
        b.vx = o.vx + clamp((tx - b.x) * k, -3, 3);
        b.vz = o.vz + clamp((tz - b.z) * k, -3, 3);
      } else {
        const dir = Math.atan2(o.wz, o.wx);
        const turn = v > 0.5 ? Math.abs(angleDiff(Math.atan2(b.vz, b.vx), dir)) : 0;
        // Bij een scherpe draai mag de voet er meteen weer bij.
        if (b.touchT <= 0 || (turn > 0.6 && b.touchT < 0.22)) this.dribbleTouch(o, dir, want);
      }
    }
    this.contest(o);
    if (b.owner === o.id || b.owner < 0) this.checkOut();
  }

  private dribbleTouch(o: Player, dir: number, want: number) {
    const b = this.ball;
    const skill = (o.stats.technique - 1) / 9;
    const t = o.sprint ? 0.42 : 0.3;
    const lead = (o.sprint ? lerp(1.15, 0.62, skill) : lerp(0.52, 0.3, skill)) * Math.min(1, want + 0.2);
    const top = this.topSpeed(o) * (o.sprint ? 1 : JOG) * want;
    // Waar is de speler bij de volgende tik? Daar iets voorbij moet de bal liggen.
    const gx = Math.cos(dir) * top - o.vx;
    const gz = Math.sin(dir) * top - o.vz;
    const gap = hyp(gx, gz) || 1;
    const ramp = Math.min(t, gap / ACCEL_BALL);
    const gain = (ACCEL_BALL * ramp * ramp) / 2 + gap * (t - ramp);
    const sx = o.vx + ((gx / gap) * gain) / t;
    const sz = o.vz + ((gz / gap) * gain) / t;
    const a = dir + this.rng.gauss((lerp(7, 2, skill) * Math.PI) / 180) * (o.sprint ? 1 : 0.6);
    let x = o.x + sx * t + Math.cos(a) * lead;
    let z = o.z + sz * t + Math.sin(a) * lead;
    // Hulp: de bal niet over de zijlijn tikken, en alleen tussen de palen over de doellijn.
    z = clamp(z, -HALF_W + 0.25, HALF_W - 0.25);
    if (Math.abs(b.z) > GOAL_HALF - 0.2) x = clamp(x, -HALF_L + 0.3, HALF_L - 0.3);
    const comp = 1 + (ROLL * t) / 2 / Math.max(2, hyp(x - b.x, z - b.z) / t);
    b.vx = ((x - b.x) / t) * comp;
    b.vz = ((z - b.z) / t) * comp;
    b.touchT = t;
    b.lastTouch = o.id;
    o.kickAnim = Math.max(o.kickAnim, o.sprint ? 0.13 : 0.08);
    this.events.push({ type: 'touch' });
  }

  /** Een verdediger die eerder bij de bal is dan de dribbelaar, pakt hem af. */
  private contest(o: Player) {
    const b = this.ball;
    if (o.noTouch > 0) return;
    const own = hyp(b.x - o.x, b.z - o.z);
    for (const p of this.players) {
      if (p.side === o.side || p.role === 0 || p.stun > 0 || p.noTouch > 0 || p.lunge > 0 || p.tackleCd > 0) continue;
      const d = hyp(b.x - p.x, b.z - p.z);
      const edge = (p.stats.defending - o.stats.technique) * 0.02;
      // Zit het lichaam van de dribbelaar ertussen, dan is de bal afgeschermd.
      if (d > 0.45 || d > own - 0.2 + edge) continue;
      if (this.rng.chance(clamp(0.5 + edge * 3, 0.25, 0.8) * (1 - 0.4 * this.slack(p.side)))) {
        this.events.push({ type: 'tackle', player: p.id, won: true });
        this.steal(p, o, 0.65);
        return;
      }
      p.tackleCd = 1;
    }
  }

  private stepLooseBall(live: boolean) {
    const b = this.ball;
    b.age += DT;
    b.x += b.vx * DT;
    b.z += b.vz * DT;
    b.y += b.vy * DT;
    if (b.y > BALL_R + 0.005 || b.vy > 0) {
      b.vy -= GRAVITY * DT;
      if (b.y <= BALL_R && b.vy < 0) {
        b.y = BALL_R;
        if (b.vy < -1.4) {
          this.events.push({ type: 'bounce', power: clamp(-b.vy / 8, 0.1, 1) });
          b.vy *= -BOUNCE;
          b.vx *= 0.9;
          b.vz *= 0.9;
        } else b.vy = 0;
      }
    } else {
      b.y = BALL_R;
      const v = hyp(b.vx, b.vz);
      const nv = Math.max(0, v - ROLL * DT);
      if (v > 0) {
        b.vx *= nv / v;
        b.vz *= nv / v;
      }
    }

    const wasIn = Math.abs(b.px) <= HALF_L;
    const nowOut = Math.abs(b.x) > HALF_L;
    if (live && wasIn && nowOut) this.checkFrame();
    if (live) {
      this.touches();
      if (b.owner >= 0) return;
      this.checkOut();
      return;
    }
    // In het net of tegen de muur.
    if (Math.abs(b.x) > HALF_L && Math.abs(b.z) < GOAL_HALF + 0.1) {
      const back = HALF_L + 0.85;
      if (Math.abs(b.x) > back) {
        b.x = Math.sign(b.x) * back;
        b.vx *= -0.1;
        b.vz *= 0.3;
      }
      b.vx *= 0.9;
      b.vz *= 0.9;
      b.z = clamp(b.z, -GOAL_HALF + 0.1, GOAL_HALF - 0.1);
    } else {
      if (Math.abs(b.x) > HALF_L + 3) {
        b.x = Math.sign(b.x) * (HALF_L + 3);
        b.vx *= -0.4;
      }
      if (Math.abs(b.z) > HALF_W + 2) {
        b.z = Math.sign(b.z) * (HALF_W + 2);
        b.vz *= -0.4;
      }
    }
  }

  /** Palen en lat: de bal kruist in deze stap de doellijn. */
  private checkFrame() {
    const b = this.ball;
    const f = (HALF_L - Math.abs(b.px)) / Math.max(1e-6, Math.abs(b.x) - Math.abs(b.px));
    const z = lerp(b.pz, b.z, f);
    const y = lerp(b.py, b.y, f);
    const post = Math.abs(Math.abs(z) - GOAL_HALF) < 0.1 && y < GOAL_H + 0.1;
    const bar = Math.abs(y - GOAL_H) < 0.1 && Math.abs(z) < GOAL_HALF + 0.05;
    if (!post && !bar) return;
    b.x = Math.sign(b.x) * (HALF_L - 0.05);
    b.vx *= -0.55;
    if (post) b.vz += this.rng.range(-3, 3);
    else b.vy = -Math.abs(b.vy) * 0.3 - 1;
    b.kind = 'loose';
    b.tried = 0;
    this.events.push({ type: 'post' });
  }

  private checkOut() {
    const b = this.ball;
    if (Math.abs(b.x) > HALF_L + BALL_R) {
      if (Math.abs(b.z) < GOAL_HALF && b.y < GOAL_H) {
        this.goal(b.x > 0);
        return;
      }
      const defending: Side = this.dir[0] > 0 === b.x > 0 ? 1 : 0;
      const last = this.players[b.lastTouch].side;
      const sx = Math.sign(b.x);
      if (last === defending) {
        const att: Side = defending === 0 ? 1 : 0;
        this.ballOut('hoekschop', att, sx * (HALF_L - 0.15), (b.z >= 0 ? 1 : -1) * (HALF_W - 0.15));
      } else this.ballOut('doelworp', defending, sx * (HALF_L - 2), 0);
      return;
    }
    if (Math.abs(b.z) > HALF_W + BALL_R) {
      const side: Side = this.players[b.lastTouch].side === 0 ? 1 : 0;
      this.ballOut('intrap', side, clamp(b.x, -HALF_L + 0.6, HALF_L - 0.6), Math.sign(b.z) * HALF_W);
    }
  }

  private goal(right: boolean) {
    const side: Side = this.dir[0] > 0 === right ? 0 : 1;
    const b = this.ball;
    let scorer = b.shooter >= 0 ? b.shooter : b.lastTouch;
    // Een schot dat van richting verandert blijft van de schutter.
    const own = this.players[scorer].side !== side;
    let assist = -1;
    if (!own) {
      this.players[scorer].goals++;
      const lp = this.lastPass;
      if (lp && lp.from !== scorer && this.players[lp.from].side === side && this.time - lp.time < 6) {
        assist = lp.from;
      }
      if (b.shooter >= 0) this.stats[side].onTarget++;
    } else scorer = b.lastTouch;
    this.score[side]++;
    this.kickoffSide = side === 0 ? 1 : 0;
    this.phase = 'goal';
    this.phaseT = 0;
    this.charge = -1;
    this.buffer = null;
    if (b.owner >= 0) b.owner = -1;
    b.target = -1;
    for (const p of this.players) p.wx = p.wz = 0;
    this.lastGoal = { type: 'goal', side, scorer, assist, own };
    this.events.push(this.lastGoal);
  }

  /** Balcontact met een losse bal. */
  private touches() {
    const b = this.ball;
    const speed = hyp(b.vx, b.vz);
    let best: Player | null = null;
    let bd = Infinity;
    for (const p of this.players) {
      if (p.noTouch > 0 || p.stun > 0.25 || (b.tried >> p.id) & 1) continue;
      const isTarget = b.target === p.id;
      const mate = b.lastTouch >= 0 && this.players[b.lastTouch].side === p.side;
      let reach = p.keeper ? 0.52 : mate ? 0.6 + (isTarget ? 0.35 : 0) : 0.38 + 0.012 * p.stats.defending;
      let top = 1.05;
      if (p.keeper) {
        const inArea = this.inArea(p.side, p.x, p.z);
        top = inArea ? 2.15 : 1.05;
        if (p.dive > 0) reach = 0.58 + 0.022 * p.keeper.reach;
      }
      if (b.y > top) continue;
      const shooter = b.shooter >= 0 ? this.players[b.shooter] : null;
      if (b.kind === 'shot' && shooter && shooter.side === p.side && speed > 6) continue;
      if (b.kind === 'pass' && !isTarget && speed > 6 && mate) continue;
      // Een tegenstander kan alleen iets met een bal die naar hem toe komt.
      if (!mate && speed > 3 && (p.x - b.px) * b.vx + (p.z - b.pz) * b.vz < 0) continue;
      const d = segDist(p.x, p.z, b.px, b.pz, b.x, b.z).d;
      if (d < reach && d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) this.touch(best, speed);
  }

  inArea(side: Side, x: number, z: number): boolean {
    const gx = -this.goalX(side);
    return hyp(x - gx, Math.max(0, Math.abs(z) - GOAL_HALF)) < AREA_R + 0.3;
  }

  private touch(p: Player, speed: number) {
    const b = this.ball;
    b.tried |= 1 << p.id;
    if (p.keeper && this.inArea(p.side, p.x, p.z)) {
      this.keeperTouch(p, speed);
      return;
    }
    if (b.kind === 'shot' && speed > 9) {
      // Schot geblokt door een veldspeler.
      if (this.rng.chance(0.72)) this.deflect(p, 0.35, 1.3);
      return;
    }
    if (b.target === p.id) {
      const ok = clamp(1.28 - speed * 0.03 + p.stats.technique * 0.012, 0.6, 1);
      if (this.rng.chance(ok)) this.takeBall(p);
      else this.deflect(p, 0.35, 0.6);
      return;
    }
    const last = b.lastTouch >= 0 ? this.players[b.lastTouch] : null;
    const rival = !last || last.side !== p.side;
    const ok = speed < 4.5
      ? 1
      : clamp(0.95 - speed * 0.045 + (p.stats.defending - 5) * 0.03, 0.12, 0.9);
    if (this.rng.chance(ok)) {
      this.takeBall(p);
    } else if (rival) this.deflect(p, 0.5, 0.7);
  }

  private deflect(p: Player, keep: number, spread: number) {
    const b = this.ball;
    const v = hyp(b.vx, b.vz) * keep;
    const a = Math.atan2(b.vz, b.vx) + this.rng.range(-spread, spread) + (keep < 0.4 ? Math.PI : 0);
    b.vx = Math.cos(a) * v;
    b.vz = Math.sin(a) * v;
    b.vy = this.rng.range(0, 2);
    b.kind = 'loose';
    b.target = -1;
    b.shooter = -1;
    b.lastTouch = p.id;
    b.tried = 0;
    p.noTouch = 0.3;
    this.events.push({ type: 'kick', power: 0.25 });
  }

  private keeperTouch(p: Player, speed: number) {
    const b = this.ball;
    const k = p.keeper!;
    const shot = b.kind === 'shot' || speed > 10;
    if (shot) {
      const ok = clamp(0.58 + 0.028 * k.reflex - Math.max(0, speed - 15) * 0.02, 0.3, 0.97);
      if (!this.rng.chance(ok)) return;
      if (b.shooter >= 0 && this.players[b.shooter].side !== p.side) {
        this.stats[this.players[b.shooter].side].onTarget++;
        this.stats[p.side].saves++;
        this.events.push({ type: 'save', player: p.id });
      }
      if (speed > 13 && this.rng.chance(0.6)) {
        // Weggebokst, meestal naar de zijkant.
        const out = this.dir[p.side];
        const sz = Math.sign(b.z - p.z || this.rng.range(-1, 1));
        const v = speed * 0.42;
        b.vx = out * v * this.rng.range(-0.15, 0.7);
        b.vz = sz * v * this.rng.range(0.6, 1);
        b.vy = this.rng.range(0, 2.5);
        b.kind = 'loose';
        b.shooter = -1;
        b.target = -1;
        b.lastTouch = p.id;
        b.tried = 0;
        p.noTouch = 0.45;
        return;
      }
    }
    this.takeBall(p, true);
    p.dive = Math.min(p.dive, 0.15);
    p.think = 0.8;
  }
}
