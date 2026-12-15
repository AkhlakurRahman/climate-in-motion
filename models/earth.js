// Original procedural assets for Climate in Motion. No external meshes or textures.
// Each model exports `meta` with a plain-language description used as accessible text.
import * as THREE from 'three';

export const meta = {
  id: 'earth',
  title: 'Data globe',
  description: 'A rotating sphere coloured by measured surface temperature anomaly: blue cooler, red warmer than 1951–1980; grey hatched where there were no measurements. Thin lines mark coastlines and every 30° of latitude and longitude.',
  license: 'MIT, original procedural geometry',
};

const ATMOS_VERT = `
varying vec3 vNormal; varying vec3 vView;
void main(){
  vec4 mv = modelViewMatrix * vec4(position,1.0);
  vNormal = normalize(normalMatrix * normal);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const ATMOS_FRAG = `
uniform vec3 uColor; uniform float uPower; uniform float uStrength;
varying vec3 vNormal; varying vec3 vView;
void main(){
  // back-side shell: strongest just outside the globe limb, fading outwards
  float a = clamp(pow(max(0.0, 0.62 - dot(vNormal, vView)), uPower) * uStrength, 0.0, 1.0);
  gl_FragColor = vec4(uColor, a);
}`;

export function createEarth({ texture, radius = 1, segments = 128 } = {}) {
  const group = new THREE.Group();
  group.name = 'earth';

  const globeMat = new THREE.MeshBasicMaterial({ map: texture ?? null, color: 0xffffff });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(radius, segments, segments / 2), globeMat);
  globe.name = 'globe';
  group.add(globe);

  // soft terminator shading so the sphere reads as 3D without changing data colours much
  const shade = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.001, 64, 32),
    new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uLight: { value: new THREE.Vector3(1, 0.4, 0.8).normalize() } },
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform vec3 uLight; varying vec3 vN; void main(){ float d = dot(normalize(vN), uLight); float a = smoothstep(0.25, -0.9, d) * 0.38; gl_FragColor = vec4(0.0, 0.01, 0.04, a);} `,
    }),
  );
  shade.name = 'shade';
  group.add(shade);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.09, 64, 32),
    new THREE.ShaderMaterial({
      vertexShader: ATMOS_VERT, fragmentShader: ATMOS_FRAG, side: THREE.BackSide,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color(0x3d8fff) }, uPower: { value: 6.0 }, uStrength: { value: 0.32 } },
    }),
  );
  atmosphere.name = 'atmosphere';
  group.add(atmosphere);

  group.add(createGraticule(radius * 1.002));

  return {
    group, globe,
    setTexture(tex) { globeMat.map = tex; globeMat.needsUpdate = true; },
    dispose() { group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); },
  };
}

export function createGraticule(r, step = 30) {
  const pts = [];
  const D = Math.PI / 180;
  const p = (lon, lat) => [r * Math.cos(lat * D) * Math.cos(lon * D), r * Math.sin(lat * D), -r * Math.cos(lat * D) * Math.sin(lon * D)];
  for (let lat = -60; lat <= 60; lat += step) {
    for (let lon = -180; lon < 180; lon += 3) pts.push(...p(lon, lat), ...p(lon + 3, lat));
  }
  for (let lon = -180; lon < 180; lon += step) {
    for (let lat = -87; lat < 87; lat += 3) pts.push(...p(lon, lat), ...p(lon, lat + 3));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13 }));
  lines.name = 'graticule';
  return lines;
}

export function createMarker({ color = 0xffe08a, size = 0.018 } = {}) {
  const g = new THREE.Group();
  const dot = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(size * 1.6, size * 2.2, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
  g.add(dot, ring);
  g.userData.ring = ring;
  return g;
}
