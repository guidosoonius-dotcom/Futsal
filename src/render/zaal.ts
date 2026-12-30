import * as THREE from 'three';
import { AREA_R, GOAL_H, GOAL_HALF, HALF_L, HALF_W } from '../sim/constants.ts';
import { blockMaterial, boxes, type BoxSpec } from './blokken.ts';

const MARGIN = 3.4;

function canvas(w: number, h: number) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return { el, g: el.getContext('2d')! };
}

function texture(el: HTMLCanvasElement) {
  const t = new THREE.CanvasTexture(el);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Lichte houten vloer vol lijnen, zoals in elke sporthal. */
function floor(): THREE.Mesh {
  const w = (HALF_L + MARGIN) * 2;
  const d = (HALF_W + MARGIN) * 2;
  const px = 52;
  const { el, g } = canvas(Math.round(w * px), Math.round(d * px));
  g.fillStyle = '#dcc79f';
  g.fillRect(0, 0, el.width, el.height);
  const shades = ['#dfcba4', '#dac59c', '#ddc8a0', '#d7c198'];
  const ph = 0.2 * px;
  for (let y = 0, r = 0; y < el.height; y += ph, r++) {
    for (let x = -((r * 137) % 160); x < el.width; x += 160) {
      g.fillStyle = shades[(r * 7 + ((x / 160) | 0) * 3 + 40) % 4];
      g.fillRect(x, y, 159, ph - 0.7);
    }
  }
  g.setTransform(px, 0, 0, px, el.width / 2, el.height / 2);
  const line = (color: string, lw: number, draw: () => void) => {
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.beginPath();
    draw();
    g.stroke();
  };
  // Lijnen van andere sporten
  line('rgba(45,110,215,.75)', 0.06, () => {
    for (const x of [-12, -4, 4]) g.rect(x, -6.6, 8, 13.2);
    g.moveTo(0, -6.6);
    g.lineTo(0, 6.6);
  });
  line('rgba(190,45,45,.7)', 0.06, () => {
    g.rect(-14, -7.6, 28, 15.2);
    g.moveTo(-9.4, 0);
    g.arc(-14.2, 0, 4.8, 0, 0.01);
  });
  line('rgba(255,255,255,.75)', 0.05, () => {
    g.rect(-6.7, -3.05, 13.4, 6.1);
    g.moveTo(-6.7, 0);
    g.lineTo(6.7, 0);
  });
  // Zaalvoetbal
  line('#23252b', 0.09, () => {
    g.rect(-HALF_L, -HALF_W, HALF_L * 2, HALF_W * 2);
    g.moveTo(0, -HALF_W);
    g.lineTo(0, HALF_W);
    g.moveTo(2.5, 0);
    g.arc(0, 0, 2.5, 0, Math.PI * 2);
    for (const s of [-1, 1]) {
      const x = s * HALF_L;
      g.moveTo(x, -GOAL_HALF - AREA_R);
      g.arc(x, -GOAL_HALF, AREA_R, -Math.PI / 2, s > 0 ? Math.PI : 0, s > 0);
      g.lineTo(x - s * AREA_R, GOAL_HALF);
      g.arc(x, GOAL_HALF, AREA_R, s > 0 ? Math.PI : 0, Math.PI / 2, s > 0);
    }
  });
  g.fillStyle = '#23252b';
  for (const x of [0, -HALF_L + 6, HALF_L - 6]) {
    g.beginPath();
    g.arc(x, 0, 0.12, 0, Math.PI * 2);
    g.fill();
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshBasicMaterial({ map: texture(el) }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
}

function bricks(w: number, h: number): THREE.MeshBasicMaterial {
  const px = 26;
  const { el, g } = canvas(Math.round(w * px), Math.round(h * px));
  g.fillStyle = '#4a3a34';
  g.fillRect(0, 0, el.width, el.height);
  const shades = ['#6f5246', '#7a5a4b', '#664a40', '#735548', '#5f463d'];
  for (let y = 0, r = 0; y < el.height; y += 6, r++) {
    for (let x = r % 2 ? -7 : 0, i = 0; x < el.width; x += 14, i++) {
      g.fillStyle = shades[(r * 5 + i * 3 + ((i * r) % 7)) % 5];
      g.fillRect(x, y, 13, 5);
    }
  }
  // Donkerder naar boven
  const grad = g.createLinearGradient(0, 0, 0, el.height);
  grad.addColorStop(0, 'rgba(25,18,16,.62)');
  grad.addColorStop(1, 'rgba(25,18,16,.08)');
  g.fillStyle = grad;
  g.fillRect(0, 0, el.width, el.height);
  return new THREE.MeshBasicMaterial({ map: texture(el) });
}

/** Rood-wit doel met net; de opening kijkt naar -x. */
export function goal(): THREE.Group {
  const parts: BoxSpec[] = [];
  const red = '#c4282d';
  const white = '#f3f1ec';
  const t = 0.12;
  const seg = 0.25;
  for (let i = 0; i < 8; i++) {
    for (const z of [-GOAL_HALF - t / 2, GOAL_HALF + t / 2]) {
      parts.push([t, seg, t, 0, seg / 2 + i * seg, z, i % 2 ? red : white]);
    }
  }
  const n = 13;
  const sw = (GOAL_HALF * 2 + t * 2) / n;
  for (let i = 0; i < n; i++) {
    parts.push([t, t, sw, 0, GOAL_H + t / 2, -GOAL_HALF - t + sw * (i + 0.5), i % 2 ? white : red]);
  }
  const depth = 0.95;
  for (const z of [-GOAL_HALF, GOAL_HALF]) {
    parts.push([depth, 0.05, 0.05, depth / 2, 0.03, z, '#e6e4de'], [0.05, GOAL_H * 0.96, 0.05, depth, GOAL_H * 0.48, z, '#e6e4de']);
    parts.push([depth, 0.05, 0.05, depth / 2, GOAL_H * 0.96, z, '#e6e4de']);
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(boxes(parts), blockMaterial));

  const p: number[] = [];
  const step = 0.25;
  const add = (...v: number[]) => p.push(...v);
  for (let z = -GOAL_HALF; z <= GOAL_HALF + 0.01; z += step) {
    add(depth, 0, z, depth, GOAL_H, z, 0, GOAL_H, z, depth, GOAL_H, z);
  }
  for (let y = 0; y <= GOAL_H + 0.01; y += step) {
    add(depth, y, -GOAL_HALF, depth, y, GOAL_HALF);
    for (const z of [-GOAL_HALF, GOAL_HALF]) add(0, y, z, depth, y, z);
  }
  for (let x = 0; x <= depth; x += step) {
    add(x, GOAL_H, -GOAL_HALF, x, GOAL_H, GOAL_HALF);
    for (const z of [-GOAL_HALF, GOAL_HALF]) add(x, 0, z, x, GOAL_H, z);
  }
  const net = new THREE.BufferGeometry();
  net.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.add(new THREE.LineSegments(net, new THREE.LineBasicMaterial({ color: '#2f8f7c', transparent: true, opacity: 0.6 })));
  return g;
}

/** De zaal van de teamfoto: baksteen, wandrek, rood-witte doelen en banken. */
export function hall(): THREE.Group {
  const root = new THREE.Group();
  root.add(floor());
  const w = (HALF_L + MARGIN) * 2;
  const d = (HALF_W + MARGIN) * 2;
  const h = 6;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), bricks(w, h));
  back.position.set(0, h / 2, -d / 2);
  root.add(back);
  const sideMat = bricks(d, h);
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d, h), sideMat);
    m.position.set((s * w) / 2, h / 2, 0);
    m.rotation.y = (-s * Math.PI) / 2;
    root.add(m);
  }
  const wood = '#c79a5b';
  const parts: BoxSpec[] = [];
  // Wandrekken tegen de lange muur en achter de doelen
  const rack = (x: number, z: number, along: boolean) => {
    for (let i = 0; i <= 3; i++) {
      const o = -2.4 + i * 1.6;
      parts.push(along ? [0.1, 3.4, 0.14, x + o, 1.8, z, wood] : [0.14, 3.4, 0.1, x, 1.8, z + o, wood]);
    }
    for (let y = 0.4; y < 3.5; y += 0.3) {
      parts.push(along ? [4.9, 0.05, 0.07, x, y, z + 0.06, wood] : [0.07, 0.05, 4.9, x, y, z, wood]);
    }
  };
  for (const x of [-15.5, -9.5, 9.5, 15.5]) rack(x, -d / 2 + 0.12, true);
  rack(-w / 2 + 0.12, 0, false);
  rack(w / 2 - 0.12, 0, false);
  // Blauwe stijlen en gymbanken
  for (const x of [-19, -12.5, -3.6, 3.6, 12.5, 19]) parts.push([0.35, h, 0.2, x, h / 2, -d / 2 + 0.1, '#26365a']);
  for (const x of [-5.6, 5.6]) {
    parts.push([4.4, 0.08, 0.36, x, 0.42, -d / 2 + 1, wood], [0.1, 0.4, 0.3, x - 1.7, 0.2, -d / 2 + 1, '#8a683a'], [0.1, 0.4, 0.3, x + 1.7, 0.2, -d / 2 + 1, '#8a683a']);
  }
  root.add(new THREE.Mesh(boxes(parts), blockMaterial));
  for (const s of [-1, 1]) {
    const g = goal();
    g.position.x = s * (HALF_L + 0.06);
    if (s < 0) g.rotation.y = Math.PI;
    root.add(g);
  }
  return root;
}
