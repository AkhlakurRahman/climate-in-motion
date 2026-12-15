// Geographic <-> 3D / texture mapping. Pure functions, shared by the globe, the 2D map and tests.
// Convention identical to THREE.SphereGeometry with an equirectangular texture:
//   u = (lon + 180) / 360, v = (lat + 90) / 180 (v = 1 at the north pole)
//   x = r cos(lat) cos(lon), y = r sin(lat), z = -r cos(lat) sin(lon)
const D2R = Math.PI / 180;

export function lonLatToUV(lon, lat) {
  return [(lon + 180) / 360, (lat + 90) / 180];
}

export function lonLatToVector(lon, lat, r = 1) {
  const la = lat * D2R, lo = lon * D2R;
  return { x: r * Math.cos(la) * Math.cos(lo), y: r * Math.sin(la), z: -r * Math.cos(la) * Math.sin(lo) };
}

export function vectorToLonLat({ x, y, z }) {
  const r = Math.hypot(x, y, z);
  return [Math.atan2(-z, x) / D2R, Math.asin(y / r) / D2R];
}

export const GRID = { nlat: 90, nlon: 180, step: 2, lat0: 89, lon0: -179 };

export function wrapLon(lon) {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

export function cellIndex(lon, lat) {
  const l = wrapLon(lon);
  const col = Math.min(GRID.nlon - 1, Math.max(0, Math.floor((l + 180) / GRID.step)));
  const row = Math.min(GRID.nlat - 1, Math.max(0, Math.floor((90 - lat) / GRID.step)));
  return { row, col };
}

export function cellCenter(row, col) {
  return { lon: GRID.lon0 + col * GRID.step, lat: GRID.lat0 - row * GRID.step };
}
