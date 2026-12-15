// Steady Ekman layer (lecture 03 Ocean: wind stress + Coriolis + friction). Pure functions, SI units.
// Vectors are { x: east, y: north }. Wind direction is a compass bearing the wind blows TOWARD.
export const OMEGA = 7.2921e-5;   // s⁻¹, Earth's rotation rate
export const RHO_WATER = 1025;    // kg m⁻³
export const RHO_AIR = 1.22;      // kg m⁻³
export const CD = 1.3e-3;         // bulk drag coefficient (assumption: constant)
export const AZ = 0.05;           // m² s⁻¹, vertical eddy viscosity (assumption, constant with depth)
export const MIN_LAT = 5;         // |φ| below this: f → 0, Ekman balance invalid

export const coriolis = (latDeg) => 2 * OMEGA * Math.sin((latDeg * Math.PI) / 180);
export const isValidLatitude = (latDeg) => Math.abs(latDeg) >= MIN_LAT && Math.abs(latDeg) < 90;

function requireLat(latDeg) {
  if (!isValidLatitude(latDeg)) throw new RangeError(`Ekman theory needs |latitude| ≥ ${MIN_LAT}° (f → 0 at the equator)`);
}

export function windStress(speed, bearingDeg) {
  const mag = RHO_AIR * CD * speed * speed;
  const b = (bearingDeg * Math.PI) / 180;
  return { x: mag * Math.sin(b), y: mag * Math.cos(b) };
}

/** Net transport per unit width, M = τ/(ρ f) rotated 90° to the right (NH) / left (SH). m² s⁻¹ */
export function transport(tau, latDeg) {
  requireLat(latDeg);
  const f = coriolis(latDeg);
  return { x: tau.y / (RHO_WATER * f), y: -tau.x / (RHO_WATER * f) };
}

export function decayDepth(latDeg, az = AZ) {
  requireLat(latDeg);
  return Math.sqrt((2 * az) / Math.abs(coriolis(latDeg)));
}

/** Current at depth z (m, positive down): speed V0 e^{-z/D}, turned by −s(π/4 + z/D). */
export function velocity(tau, latDeg, z, { az = AZ } = {}) {
  requireLat(latDeg);
  const f = coriolis(latDeg), s = Math.sign(f);
  const tmag = Math.hypot(tau.x, tau.y);
  if (tmag === 0) return { x: 0, y: 0 };
  const D = decayDepth(latDeg, az);
  const v0 = tmag / (RHO_WATER * Math.sqrt(az * Math.abs(f)));
  const theta = Math.atan2(tau.y, tau.x) - s * (Math.PI / 4 + z / D);
  const sp = v0 * Math.exp(-z / D);
  return { x: sp * Math.cos(theta), y: sp * Math.sin(theta) };
}

export function integrateSpiral(tau, latDeg, { az = AZ, n = 4000 } = {}) {
  const D = decayDepth(latDeg, az), zmax = 12 * D, dz = zmax / n;
  let x = 0, y = 0;
  for (let i = 0; i < n; i++) {
    const a = velocity(tau, latDeg, i * dz, { az }), b = velocity(tau, latDeg, (i + 1) * dz, { az });
    x += 0.5 * (a.x + b.x) * dz; y += 0.5 * (a.y + b.y) * dz;
  }
  return { x, y };
}

const wrap = (d) => { while (d > 180) d -= 360; while (d <= -180) d += 360; return d; };

export function profile(tau, latDeg, depths, opts) {
  const wind = Math.atan2(tau.y, tau.x);
  return depths.map((z) => {
    const v = velocity(tau, latDeg, z, opts);
    const speed = Math.hypot(v.x, v.y);
    return { z, ...v, speed, relAngle: speed ? wrap(((Math.atan2(v.y, v.x) - wind) * 180) / Math.PI) : 0 };
  });
}

export function relAngleDeg(v, w) {
  return wrap(((Math.atan2(v.y, v.x) - Math.atan2(w.y, w.x)) * 180) / Math.PI);
}
