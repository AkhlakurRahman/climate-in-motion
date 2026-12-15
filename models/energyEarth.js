// Stylised planet for the energy-balance scene + "sunlight skin" that morphs from the
// intercepting disc (area πR²) to the full sphere (area 4πR²), and an emission-level shell.
import * as THREE from 'three';

export const meta = {
  id: 'energy-earth', title: 'Planet, sunlight disc and emission shell',
  description: 'A blue planet lit from the left. A bright yellow disc in front of it shows the sunlight it catches (area π R²); the disc can be wrapped around the whole planet (area 4 π R²). A faint outer shell marks the height from which heat escapes to space.',
  license: 'MIT, original procedural geometry',
};

export function planetTexture(coast, w = 1024, h = 512) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, h);
  grd.addColorStop(0, '#dfe9f5'); grd.addColorStop(0.09, '#5d86b8'); grd.addColorStop(0.5, '#1f5f9e'); grd.addColorStop(0.91, '#5d86b8'); grd.addColorStop(1, '#eef3fa');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(214,236,255,.85)'; g.lineWidth = 1.6; g.beginPath();
  const X = (lon) => ((lon + 180) / 360) * w, Y = (lat) => ((90 - lat) / 180) * h;
  for (const line of coast) for (let k = 0; k < line.length; k += 2) {
    if (k === 0 || Math.abs(line[k] - line[k - 2]) > 180) g.moveTo(X(line[k]), Y(line[k + 1])); else g.lineTo(X(line[k]), Y(line[k + 1]));
  }
  g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * Sunlight skin. Base shape = sphere vertices projected onto the plane facing the Sun (-X side),
 * i.e. the disc of radius R; morph target = the sphere itself. morph 0 → disc, 1 → sphere.
 */
export function createSunlightSkin({ radius = 1, offset = 1.02 } = {}) {
  const geo = new THREE.SphereGeometry(radius * offset, 96, 48);
  const sphere = geo.attributes.position.array.slice();
  const disc = geo.attributes.position.array.slice();
  for (let i = 0; i < disc.length; i += 3) disc[i] = -radius * 1.55; // flatten onto plane x = -1.55R facing the Sun
  geo.setAttribute('position', new THREE.Float32BufferAttribute(disc, 3));
  geo.morphAttributes.position = [new THREE.Float32BufferAttribute(sphere, 3)];
  geo.morphTargetsRelative = false;
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.morphTargetInfluences = [0];
  mesh.name = 'sunlight-skin';
  return {
    mesh,
    setMorph(m) {
      const x = Math.max(0, Math.min(1, m));
      mesh.morphTargetInfluences[0] = x;
      // same total energy over 1→4× the area: brightness falls to a quarter
      const areaFactor = 1 + 3 * x;
      mat.opacity = 0.62 / areaFactor + 0.06;
      mat.color.setHSL(0.13 - 0.04 * x, 1, 0.62 - 0.12 * x);
    },
  };
}

export function createEmissionShell({ radius = 1 } = {}) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xff8a5b, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), mat);
  const wire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(radius, 3)), new THREE.LineBasicMaterial({ color: 0xff9b70, transparent: true, opacity: 0.08 }));
  const g = new THREE.Group(); g.add(mesh, wire); g.name = 'emission-shell';
  return { group: g, setRadius(r) { g.scale.setScalar(r / radius); } };
}
