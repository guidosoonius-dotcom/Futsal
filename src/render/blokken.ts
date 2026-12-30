import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type BoxSpec = [w: number, h: number, d: number, x: number, y: number, z: number, color: string];

const c = new THREE.Color();

/** Voegt gekleurde blokjes samen tot één vorm, zodat ze samen één tekenopdracht zijn. */
export function boxes(specs: BoxSpec[]): THREE.BufferGeometry {
  const parts = specs.map(([w, h, d, x, y, z, color]) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y, z);
    g.deleteAttribute('uv');
    c.set(color);
    const n = g.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const out = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return out;
}

export const blockMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
