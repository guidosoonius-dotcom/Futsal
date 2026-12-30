import * as THREE from 'three';
import type { Look } from '../sim/types.ts';
import { blockMaterial, boxes, type BoxSpec } from './blokken.ts';

export interface Kit {
  shirt: string;
  shorts: string;
  socks: string;
}

/** Wat een poppetje in dit beeld doet; hoeken in radialen, tijden van 0 tot 1. */
export interface Pose {
  speed: number;
  kick: number;
  /** -1 of 1: duik naar links of rechts, met de voortgang. */
  dive: number;
  slide: number;
  cheer: number;
  stun: boolean;
  time: number;
}

const HIP = 0.52;

/** Blokpoppetje van ongeveer drie hoofden hoog. Kijkt naar +x. */
export class Poppetje {
  readonly root = new THREE.Group();
  private tilt = new THREE.Group();
  private legs: THREE.Mesh[] = [];
  private arms: THREE.Mesh[] = [];
  private phase = Math.random() * 6;

  constructor(look: Look, kit: Kit, keeper = false) {
    const s = look.skin;
    const hy = 1.5; // midden van het hoofd
    const body: BoxSpec[] = [
      [0.36, 0.24, 0.5, 0, HIP + 0.06, 0, kit.shorts],
      [0.36, 0.52, 0.54, 0, HIP + 0.42, 0, kit.shirt],
      [0.2, 0.1, 0.22, 0, 1.2, 0, s],
      [0.5, 0.54, 0.52, 0, hy, 0, s],
      // Ogen en neus
      [0.03, 0.09, 0.07, 0.25, hy + 0.05, -0.12, '#201a18'],
      [0.03, 0.09, 0.07, 0.25, hy + 0.05, 0.12, '#201a18'],
      [0.06, 0.1, 0.08, 0.27, hy - 0.04, 0, s],
    ];
    const h = look.hair;
    if (h && look.hairStyle !== 'kaal') {
      body.push([0.54, 0.12, 0.56, -0.01, hy + 0.3, 0, h], [0.12, 0.34, 0.56, -0.22, hy + 0.12, 0, h]);
      if (look.hairStyle === 'kuif') body.push([0.2, 0.12, 0.46, 0.14, hy + 0.4, 0, h]);
      if (look.hairStyle === 'krullen') {
        for (const [x, z] of [[0.16, -0.18], [0.18, 0.06], [0, 0.2], [-0.02, -0.06], [-0.18, 0.12], [-0.18, -0.16]]) {
          body.push([0.18, 0.16, 0.18, x, hy + 0.41, z, h]);
        }
      }
    }
    if (look.beard !== 'geen') {
      const bc = look.beardColor ?? h ?? '#3a2b22';
      const bh = look.beard === 'vol' ? 0.26 : look.beard === 'kort' ? 0.18 : 0.14;
      body.push([0.1, bh, 0.55, 0.22, hy - 0.27 + bh / 2 - (look.beard === 'vol' ? 0.06 : 0), 0, bc]);
      body.push([0.2, bh * 0.7, 0.55, 0.1, hy - 0.24 + bh / 2, 0, bc]);
      body.push([0.035, 0.04, 0.24, 0.265, hy - 0.11, 0, bc]);
      body.push([0.04, 0.045, 0.16, 0.262, hy - 0.17, 0, '#a5564b']);
    } else {
      body.push([0.03, 0.045, 0.2, 0.25, hy - 0.16, 0, '#a5564b']);
    }
    this.tilt.add(new THREE.Mesh(boxes(body), blockMaterial));

    const leg = boxes([
      [0.2, 0.18, 0.2, 0, -0.06, 0, kit.shorts],
      [0.16, 0.12, 0.16, 0, -0.2, 0, s],
      [0.17, 0.18, 0.17, 0, -0.34, 0, kit.socks],
      [0.3, 0.1, 0.18, 0.05, -0.47, 0, '#1a1a1d'],
    ]);
    const glove = keeper ? '#d8f24a' : s;
    const arm = boxes([
      [0.17, keeper ? 0.38 : 0.2, 0.15, 0, keeper ? -0.17 : -0.08, 0, kit.shirt],
      [0.12, 0.24, 0.12, 0, -0.28, 0, keeper ? kit.shirt : s],
      [0.16, 0.14, 0.16, 0, -0.43, 0, glove],
    ]);
    for (const z of [-0.13, 0.13]) {
      const m = new THREE.Mesh(leg, blockMaterial);
      m.position.set(0, HIP, z);
      this.legs.push(m);
      this.tilt.add(m);
    }
    for (const z of [-0.35, 0.35]) {
      const m = new THREE.Mesh(arm, blockMaterial);
      m.position.set(0, HIP + 0.64, z);
      this.arms.push(m);
      this.tilt.add(m);
    }
    this.root.add(this.tilt);
  }

  /** Vaste houding voor het teamportret. */
  squat() {
    this.tilt.position.y = -0.36;
    this.legs[0].rotation.z = 1.35;
    this.legs[1].rotation.z = -1.3;
    this.legs[1].position.y = HIP - 0.05;
    this.arms.forEach((a) => (a.rotation.z = 0.8));
  }

  pose(p: Pose, dt: number) {
    this.phase += dt * (3 + p.speed * 2.1);
    const run = Math.min(1, p.speed / 5);
    const swing = Math.sin(this.phase) * run * 0.95;
    const [l, r] = this.legs;
    const [al, ar] = this.arms;
    l.rotation.z = swing;
    r.rotation.z = -swing;
    al.rotation.set(0, 0, -swing * 0.9);
    ar.rotation.set(0, 0, swing * 0.9);
    this.tilt.rotation.set(0, 0, -run * 0.13);
    this.tilt.position.set(0, Math.abs(Math.cos(this.phase)) * run * 0.07, 0);
    if (p.speed < 0.5) {
      // Rustig ademen
      this.tilt.position.y = Math.sin(p.time * 3 + this.phase) * 0.012;
    }
    if (p.kick > 0) r.rotation.z = p.kick > 0.6 ? -1.1 : 1.3 * (p.kick / 0.6);
    if (p.slide > 0) {
      this.tilt.rotation.z = 0.75;
      this.tilt.position.y = -0.12;
      r.rotation.z = 1.0;
      l.rotation.z = 0.5;
    }
    if (p.stun) {
      this.tilt.rotation.z = -0.35;
      this.tilt.position.y = -0.05;
    }
    if (p.dive !== 0) {
      const s = Math.sign(p.dive);
      const k = Math.min(1, Math.abs(p.dive) * 2.2);
      this.tilt.rotation.x = s * 1.25 * k;
      this.tilt.position.y = 0.25 * Math.sin(Math.min(1, Math.abs(p.dive)) * Math.PI) + 0.1 * k;
      al.rotation.x = -s * 0.2 - 2.6;
      ar.rotation.x = -s * 0.2 + 2.6;
    }
    if (p.cheer > 0) {
      const t = p.time * 9;
      this.tilt.position.y = Math.abs(Math.sin(t)) * 0.45;
      al.rotation.set(-2.7 + Math.sin(t) * 0.3, 0, 0);
      ar.rotation.set(2.7 - Math.sin(t) * 0.3, 0, 0);
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.tilt.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose();
    });
  }
}
