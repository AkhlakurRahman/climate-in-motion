// Deterministic procedural starfield (seeded PRNG, so screenshots are reproducible).
import * as THREE from 'three';

export const meta = {
  id: 'starfield', title: 'Starfield backdrop',
  description: 'Decorative background of faint points; carries no data.',
  license: 'MIT, original procedural geometry',
};

export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createStarfield({ count = 1800, radius = 60, seed = 42 } = {}) {
  const rnd = mulberry32(seed);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    const r = radius * (0.7 + 0.3 * rnd());
    pos.set([r * s * Math.cos(th), r * u, r * s * Math.sin(th)], i * 3);
    const warm = rnd();
    const b = 0.55 + 0.45 * rnd();
    col.set([b * (0.85 + 0.15 * warm), b * 0.9, b * (1.0 - 0.15 * warm)], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.name = 'starfield';
  return pts;
}
