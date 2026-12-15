// Procedural ocean column: translucent water block with depth rings and an animated sea surface.
import * as THREE from 'three';

export const meta = {
  id: 'ocean-column', title: 'Ocean column',
  description: 'A transparent block of sea water seen from above at an angle. White arrows above the surface show the wind. Teal arrows inside show the current at increasing depth: they shrink and turn with depth. A thick gold arrow shows the net water transport of the whole layer.',
  license: 'MIT, original procedural geometry',
};

export function createOceanColumn({ width = 3.4, height = 4.6 } = {}) {
  const group = new THREE.Group();
  group.name = 'ocean-column';
  // water volume with a vertical colour gradient (light at the top, deep blue below)
  const box = new THREE.BoxGeometry(width, height, width, 1, 24, 1);
  const col = [], pos = box.attributes.position;
  const top = new THREE.Color(0x2bb7c4), bottom = new THREE.Color(0x061a3a), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) + height / 2) / height; c.copy(bottom).lerp(top, Math.pow(t, 1.6)); col.push(c.r, c.g, c.b); }
  box.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const water = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.FrontSide }));
  water.position.y = -height / 2;
  group.add(water);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, width)), new THREE.LineBasicMaterial({ color: 0x7fe3ef, transparent: true, opacity: 0.35 }));
  edges.position.y = -height / 2;
  group.add(edges);
  // sea surface
  const surfGeo = new THREE.PlaneGeometry(width, width, 48, 48);
  surfGeo.rotateX(-Math.PI / 2);
  const base = surfGeo.attributes.position.array.slice();
  const surface = new THREE.Mesh(surfGeo, new THREE.MeshStandardMaterial({ color: 0x46d3df, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  group.add(surface);
  const surfWire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.PlaneGeometry(width, width, 12, 12).rotateX(-Math.PI / 2)), new THREE.LineBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.12 }));
  surfWire.position.y = 0.005;
  group.add(surfWire);
  const rings = new THREE.Group();
  group.add(rings);
  return {
    group, surface, rings, width, height,
    /** draw horizontal depth markers at given y positions */
    setRings(ys) {
      rings.clear();
      for (const y of ys) {
        const g = new THREE.EdgesGeometry(new THREE.PlaneGeometry(width, width).rotateX(-Math.PI / 2));
        const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9ae8f2, transparent: true, opacity: 0.18 }));
        l.position.y = y; rings.add(l);
      }
    },
    wave(t, amp = 0.035) {
      const p = surfGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[3 * i], z = base[3 * i + 2];
        p.setY(i, amp * (Math.sin(x * 2.1 + t * 1.3) + 0.6 * Math.sin(z * 2.7 - t * 1.7)));
      }
      p.needsUpdate = true;
    },
  };
}
