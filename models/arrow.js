// Procedural 3D arrow (cylinder shaft + cone head) pointing along +X; length is adjustable.
import * as THREE from 'three';

export const meta = {
  id: 'arrow', title: 'Vector arrow',
  description: 'Solid arrow whose length shows the size of a flux or velocity and whose direction shows where it points.',
  license: 'MIT, original procedural geometry',
};

export function createArrow({ length = 1, radius = 0.03, headLength = 0.18, headRadius = 0.08, color = 0xffffff, emissive = 0.35, opacity = 1 } = {}) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: emissive, roughness: 0.45, metalness: 0.05, transparent: opacity < 1, opacity });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 20), mat);
  shaft.rotation.z = -Math.PI / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(headRadius, headLength, 24), mat);
  head.rotation.z = -Math.PI / 2;
  group.add(shaft, head);
  const api = {
    group, material: mat,
    setLength(L) {
      const l = Math.max(0, L);
      group.visible = l > 1e-4;
      const h = Math.min(headLength, l * 0.6);
      const s = Math.max(1e-4, l - h);
      shaft.scale.set(1, s, 1);
      shaft.position.x = s / 2;
      head.scale.set(h / headLength || 1e-4, h / headLength || 1e-4, h / headLength || 1e-4);
      head.position.x = s + h / 2;
      api.length = l;
    },
    setColor(c) { mat.color.set(c); mat.emissive.set(c); },
    length,
  };
  api.setLength(length);
  return api;
}
