import * as THREE from 'three';
import { KEEPER, SQUAD } from '../data/alphia.ts';
import { BALL_R, HALF_L } from '../sim/constants.ts';
import type { Match } from '../sim/match.ts';
import type { Control } from '../sim/types.ts';
import { clamp, hyp, lerp } from '../sim/util.ts';
import { Poppetje, type Pose } from './poppetje.ts';
import { hall } from './zaal.ts';

const VIEW_W = 24;
/** Poppetjes iets groter dan echt, voor de leesbaarheid op een klein scherm. */
const DOLL = 1.18;
/** De bal wordt groter getekend dan hij rekent, anders is hij op een telefoon niet te volgen. */
const BALL_VIEW = 0.225;
const FOV = 30;
const PITCH = 0.68;

const IDLE_POSE: Pose = { speed: 0, kick: 0, dive: 0, slide: 0, cheer: 0, stun: false, time: 0 };

/** Volgorde van links naar rechts op de teamfoto. */
const BACK_ROW = ['Ernst-Jan', 'Marius', 'Steven', 'Sander', 'Rachid'];
const FRONT_ROW = ['Jonathan', 'Guido', 'Alex'];
const BACK_X = 0.75;
const FRONT_X = 2.1;

export interface Tag {
  name: string;
  x: number;
  y: number;
  front: boolean;
}

export class Beeld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 2, 0.5, 90);
  private pitch = new THREE.Group();
  private portrait = new THREE.Group();
  private dolls: Poppetje[] = [];
  private portraitDolls: { doll: Poppetje; name: string; front: boolean }[] = [];
  private ball: THREE.Mesh;
  private shadows: THREE.InstancedMesh;
  private ring: THREE.Mesh;
  private targetRing: THREE.Mesh;
  private aim: THREE.Mesh;
  private camX = 0;
  private camZ = 0;
  private zoom = 1;
  private shake = 0;
  private time = 0;
  private v = new THREE.Vector3();
  private m4 = new THREE.Matrix4();
  private w = 1;
  private h = 1;
  private calm = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement) {
    // powerPreference blijft bewust op de standaardwaarde, zie hoofdstuk 9 van het ontwerp.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.scene.background = new THREE.Color('#2b211e');
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#d8c3a6', 3.1));
    const sun = new THREE.DirectionalLight('#fff4e2', 1.25);
    sun.position.set(-7, 10, 7);
    this.scene.add(sun, hall(), this.pitch, this.portrait);

    this.ball = new THREE.Mesh(this.ballGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true }));
    const blob = new THREE.CircleGeometry(0.42, 20);
    blob.rotateX(-Math.PI / 2);
    this.shadows = new THREE.InstancedMesh(
      blob,
      new THREE.MeshBasicMaterial({ color: '#1c130d', transparent: true, opacity: 0.32, depthWrite: false }),
      11,
    );
    this.shadows.frustumCulled = false;
    const ring = (r0: number, r1: number, color: string, opacity: number) => {
      const g = new THREE.RingGeometry(r0, r1, 32);
      g.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
      m.position.y = 0.03;
      return m;
    };
    this.ring = ring(0.5, 0.68, '#1f6fd6', 0.95);
    this.targetRing = ring(0.5, 0.62, '#ffffff', 0.9);
    this.aim = new THREE.Mesh(
      new THREE.RingGeometry(0.16, 0.25, 24),
      new THREE.MeshBasicMaterial({ color: '#ffd23f', depthTest: false, side: THREE.DoubleSide }),
    );
    this.aim.rotation.y = Math.PI / 2;
    // Donkere rand, en een lichte schijf die ook door spelers heen te zien is.
    const rim = new THREE.Mesh(
      new THREE.IcosahedronGeometry(BALL_VIEW * 1.2, 2),
      new THREE.MeshBasicMaterial({ color: '#16240f', side: THREE.BackSide }),
    );
    const ghost = new THREE.Mesh(
      new THREE.IcosahedronGeometry(BALL_VIEW, 2),
      new THREE.MeshBasicMaterial({
        color: '#e8ff5a', transparent: true, opacity: 0.8, depthFunc: THREE.GreaterDepth, depthWrite: false,
      }),
    );
    ghost.renderOrder = 5;
    this.ball.add(rim, ghost);
    this.pitch.add(this.ball, this.shadows, this.ring, this.targetRing, this.aim);
    this.pitch.visible = false;
    this.buildPortrait();
  }

  private ballGeometry() {
    const g = new THREE.IcosahedronGeometry(BALL_VIEW, 1);
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const white = new THREE.Color('#fbfbf7');
    const green = new THREE.Color('#38c24a');
    for (let i = 0; i < n; i++) ((((i / 3) | 0) % 4 === 0) ? green : white).toArray(col, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  }

  /** Het team in de opstelling van de teamfoto, voor het rechter doel. */
  private buildPortrait() {
    const kit = { shirt: '#f26a1b', shorts: '#18181b', socks: '#f4f2ee' };
    const place = (name: string, front: boolean, i: number) => {
      const keeper = name === KEEPER.name;
      const def = keeper ? KEEPER : SQUAD.find((p) => p.name === name)!;
      const doll = new Poppetje(def.look, keeper ? { ...kit, shirt: '#1f6fd6' } : kit, keeper);
      doll.root.position.set(HALF_L - (front ? FRONT_X : BACK_X), 0, front ? -0.96 + i * 0.96 : -1.92 + i * 0.96);
      doll.root.rotation.y = Math.PI;
      if (front) doll.squat();
      this.portrait.add(doll.root);
      this.portraitDolls.push({ doll, name, front });
    };
    BACK_ROW.forEach((n, i) => place(n, false, i));
    FRONT_ROW.forEach((n, i) => place(n, true, i));
    const g = new THREE.CircleGeometry(0.42, 20);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: '#1c130d', transparent: true, opacity: 0.3, depthWrite: false });
    for (const { doll } of this.portraitDolls) {
      const s = new THREE.Mesh(g, mat);
      s.position.set(doll.root.position.x, 0.02, doll.root.position.z);
      this.portrait.add(s);
    }
    const ball = new THREE.Mesh(this.ball.geometry, this.ball.material);
    ball.position.set(HALF_L - 2.6, BALL_VIEW, 1.62);
    this.portrait.add(ball);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  startMatch(m: Match) {
    for (const d of this.dolls) d.dispose();
    this.dolls = m.players.map((p) => {
      const t = m.teams[p.side];
      const def = p.role === 0 ? t.keeper : t.field[p.role - 1];
      const kit = { shirt: p.role === 0 ? t.kit.keeper : t.kit.shirt, shorts: t.kit.shorts, socks: t.kit.socks };
      const d = new Poppetje(def.look, kit, p.role === 0);
      d.root.scale.setScalar(DOLL);
      this.pitch.add(d.root);
      return d;
    });
    this.camX = this.camZ = 0;
    this.zoom = 1;
    this.pitch.visible = true;
    this.portrait.visible = false;
  }

  bump(amount: number) {
    if (!this.calm.matches) this.shake = Math.max(this.shake, amount);
  }

  /** Teamportret; geeft de plek van de naambordjes in beeldpunten terug. */
  drawPortrait(dt: number, picked: string[]): Tag[] {
    this.time += dt;
    this.pitch.visible = false;
    this.portrait.visible = true;
    for (const { doll, name, front } of this.portraitDolls) {
      const on = picked.includes(name) || name === KEEPER.name;
      const k = on ? 1 : 0;
      if (!front) doll.pose({ ...IDLE_POSE, time: this.time }, dt);
      const x = HALF_L - (front ? FRONT_X : BACK_X) - k * 0.16;
      doll.root.position.x += (x - doll.root.position.x) * Math.min(1, dt * 10);
    }
    const aspect = this.w / this.h;
    // Het team vult de rechterkant; links staat het menu.
    const need = 5 / 0.56;
    const dist = Math.max(need / (2 * Math.tan((FOV * Math.PI) / 360) * aspect), 5.6);
    const width = 2 * Math.tan((FOV * Math.PI) / 360) * dist * aspect;
    const off = width * 0.215;
    this.camera.position.set(HALF_L - 1.4 - dist, 3.5, -off);
    this.camera.lookAt(HALF_L - 1.4, 0.98, -off);
    this.renderer.render(this.scene, this.camera);
    return this.portraitDolls.map(({ doll, name, front }) => {
      const p = doll.root.position;
      const s = this.project(front ? p.x - 0.75 : p.x, front ? -0.1 : 2.16, p.z);
      return { name, front, x: s.x, y: s.y };
    });
  }

  /** Punt op het veld naar beeldpunten. */
  project(x: number, y: number, z: number) {
    this.v.set(x, y, z).project(this.camera);
    return { x: ((this.v.x + 1) / 2) * this.w, y: ((1 - this.v.y) / 2) * this.h };
  }

  /** alpha: hoe ver we tussen de vorige en de huidige rekenstap zitten. */
  drawMatch(m: Match, alpha: number, dt: number, input: Control) {
    this.time += dt;
    const b = m.ball;
    const bx = lerp(b.px, b.x, alpha);
    const by = lerp(b.py, b.y, alpha);
    const bz = lerp(b.pz, b.z, alpha);
    const goal = m.phase === 'goal';
    const scorer = goal && m.lastGoal && !m.lastGoal.own ? m.players[m.lastGoal.scorer] : null;

    m.players.forEach((p, i) => {
      const d = this.dolls[i];
      const x = lerp(p.px, p.x, alpha);
      const z = lerp(p.pz, p.z, alpha);
      const out = m.dir[p.side];
      d.root.position.set(x, 0, z);
      d.root.rotation.y = -(p.dive > 0 ? (out > 0 ? 0 : Math.PI) : p.face);
      const cheer = scorer && p.side === scorer.side && (p === scorer || hyp(p.x - scorer.x, p.z - scorer.z) < 7) ? 1 : 0;
      d.pose({
        speed: hyp(p.vx, p.vz),
        kick: p.kickAnim / 0.25,
        dive: p.dive > 0 ? Math.sign(p.diveDir) * out * (1 - p.dive / 0.5) || 0.01 : 0,
        slide: p.lunge > 0 ? 1 : 0,
        cheer,
        stun: p.stun > 0.05 && p.stun < 5,
        time: this.time + i,
      }, dt);
      this.m4.makeTranslation(x, 0.02 + i * 0.0004, z);
      this.shadows.setMatrixAt(i, this.m4);
    });
    const bs = 0.45 / (1 + by * 0.4);
    this.m4.makeScale(bs, 1, bs).setPosition(bx, 0.026, bz);
    this.shadows.setMatrixAt(10, this.m4);
    this.shadows.instanceMatrix.needsUpdate = true;

    this.ball.position.set(bx, by - BALL_R + BALL_VIEW, bz);
    const o = m.owner();
    this.ball.rotation.x += b.vz * dt * 5;
    this.ball.rotation.z -= b.vx * dt * 5;

    const me = m.players[m.controlled];
    this.ring.visible = m.phase !== 'goal' && m.phase !== 'end';
    this.ring.position.x = lerp(me.px, me.x, alpha);
    this.ring.position.z = lerp(me.pz, me.z, alpha);
    const t = m.phase === 'play' || m.phase === 'restart' ? m.aimTarget : -1;
    this.targetRing.visible = t >= 0;
    if (t >= 0) {
      this.targetRing.position.set(m.players[t].x, 0.03, m.players[t].z);
      (this.targetRing.material as THREE.MeshBasicMaterial).color.set(m.aimRisk ? '#e0342b' : '#ffffff');
    }
    const own = o === me && !b.held;
    this.aim.visible = own && m.charge >= 0;
    if (this.aim.visible) {
      const s = m.dir[0];
      this.aim.position.set(s * HALF_L, 0.25 + m.charge * m.charge * 1.35, m.userAimZ(me, input));
      const k = 1.25 - m.charge * 0.35;
      this.aim.scale.set(k, k, 1);
    }

    // Camera volgt de bal en kijkt een stukje vooruit.
    const lead = o ? o.vx * 0.28 : clamp(b.vx * 0.12, -2, 2);
    const aspect = this.w / this.h;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const fast = clamp(Math.abs(o ? o.vx : b.vx) / 14, 0, 1);
    const wantZoom = goal ? 0.72 : 1 + fast * 0.07;
    this.zoom += (wantZoom - this.zoom) * Math.min(1, dt * 1.6);
    const dist = Math.max(VIEW_W / (2 * tan * aspect), 11.4 / (2 * tan)) * this.zoom;
    const half = tan * aspect * dist;
    // Ruimte achter het doel, zodat het niet onder de knoppen verdwijnt.
    const limit = Math.max(0, HALF_L + 3.6 - half);
    const fx = scorer ? scorer.x : bx + lead;
    const fz = scorer ? scorer.z : bz;
    this.camX += (clamp(fx, -limit, limit) - this.camX) * Math.min(1, dt * 4.5);
    this.camZ += (fz * 0.3 - this.camZ) * Math.min(1, dt * 3);
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const q = this.shake * this.shake * 0.5;
    const jx = Math.sin(this.time * 61) * q;
    const jy = Math.cos(this.time * 53) * q;
    this.camera.position.set(
      this.camX + jx,
      Math.sin(PITCH) * dist + jy,
      this.camZ + 0.4 + Math.cos(PITCH) * dist,
    );
    this.camera.lookAt(this.camX + jx, 0.2 + jy, this.camZ + 0.4);
    this.renderer.render(this.scene, this.camera);
  }

  get drawCalls() {
    return this.renderer.info.render.calls;
  }
}
