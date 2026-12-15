// Procedural ocean column (density-shaded water block) and a glowing water parcel for the density lab.
import * as THREE from 'three';

export const meta = {
  id: 'water-column', title: 'Stratified water column and parcel',
  description: 'A tall translucent block of ocean, light at the warm surface and dark where deep water is cold and dense, with a glowing sphere that stands for one parcel of seawater.',
  license: 'MIT, original procedural geometry',
};

/** colourAt(t) gives a CSS colour for t in [0, 1] from surface (0) to bottom (1). */
export function createWaterColumn({ height = 5.6, width = 2.2, colourAt }) {
  const group = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  for (let i = 0; i < 256; i++) { g.fillStyle = colourAt(i / 255); g.fillRect(0, i, 4, 1); }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const box = new THREE.Mesh(new THREE.BoxGeometry(width, height, width),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.38, depthWrite: false, side: THREE.FrontSide }));
  group.add(box);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box.geometry), new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35 }));
  group.add(edges);
  const surface = new THREE.Mesh(new THREE.PlaneGeometry(width, width), new THREE.MeshBasicMaterial({ color: 0x7fe6ff, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }));
  surface.rotation.x = -Math.PI / 2; surface.position.y = height / 2; group.add(surface);
  // neutral-depth frame
  const s = width / 2 + 0.06;
  const ringGeo = new THREE.BufferGeometry().setFromPoints([[-s, -s], [s, -s], [s, s], [-s, s], [-s, -s]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const ring = new THREE.Line(ringGeo, new THREE.LineBasicMaterial({ color: 0x7fb6ff, transparent: true, opacity: 0.95 }));
  const ringPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, width), new THREE.MeshBasicMaterial({ color: 0x7fb6ff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
  ringPlane.rotation.x = -Math.PI / 2;
  const neutral = new THREE.Group(); neutral.add(ring, ringPlane); group.add(neutral);
  return { group, box, surface, neutral, height };
}

export function createParcel({ radius = 0.2 } = {}) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.9, roughness: 0.3 });
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.9, 24, 12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(core, halo);
  return {
    group,
    setColour(hex) { mat.color.set(hex); mat.emissive.set(hex); halo.material.color.set(hex); },
  };
}
