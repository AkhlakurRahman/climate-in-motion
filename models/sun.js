// Procedural Sun: emissive core + soft additive halo sprite (canvas-generated texture).
import * as THREE from 'three';

export const meta = {
  id: 'sun', title: 'Sun',
  description: 'A glowing yellow sphere on the left; it is the energy source. Size and distance are not to scale.',
  license: 'MIT, original procedural geometry',
};

export function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, col] of stops) grd.addColorStop(o, col);
  g.fillStyle = grd; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function createSun({ radius = 0.9 } = {}) {
  const group = new THREE.Group();
  group.name = 'sun';
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: radialTexture([[0, 'rgba(255,240,190,1)'], [0.18, 'rgba(255,214,110,.85)'], [0.45, 'rgba(255,150,40,.25)'], [1, 'rgba(255,120,20,0)']]),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  halo.scale.setScalar(radius * 6);
  group.add(core, halo);
  group.userData.halo = halo;
  return group;
}
