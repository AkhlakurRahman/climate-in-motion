// Seawater density: linear equation of state (lecture 03 Ocean, slide 1: ρ = ρ(T, S, p), ρ ≈ 1000–1040 kg m⁻³).
// Linearised about a reference state; coefficients are typical textbook values (e.g. Vallis 2017, linear EOS).
// Simplification (labelled in the UI): the compressibility term is linear in pressure, so in-situ values are approximate.

export const RHO0 = 1027;      // kg m⁻³ at T0, S0, p = 0
export const T0 = 10;          // °C
export const S0 = 35;          // g kg⁻¹ (≈ psu)
export const ALPHA = 1.67e-4;  // K⁻¹ thermal expansion
export const BETA = 7.8e-4;    // (g/kg)⁻¹ haline contraction
export const GAMMA = 4.39e-10; // Pa⁻¹ compressibility
export const G = 9.81;
export const ZMAX = 3000;      // m, depth of the model column
export const RANGES = { T: [-2, 30], S: [30, 40], z: [0, ZMAX] };
export const K_MOVE = 800;     // m per model-second per (kg m⁻³) — illustrative relaxation speed
export const MAX_SPEED = 250;  // m per model-second (animation cap, not a real sinking speed)

export const pressure = (z) => RHO0 * G * z; // hydrostatic, Pa (relative to the surface)
export const density = (T, S, z = 0) => RHO0 * (1 - ALPHA * (T - T0) + BETA * (S - S0) + GAMMA * pressure(z));
/** Potential-density anomaly σ = ρ(T, S, 0) − ρ0 */
export const sigma = (T, S) => density(T, S, 0) - RHO0;
export const partials = () => ({ dT: -RHO0 * ALPHA, dS: RHO0 * BETA, dp: RHO0 * GAMMA });

/** Idealised mid-latitude column: warm, salty surface over cold deep water (illustrative profile). */
export function ambient(z) {
  return { T: 1 + 17 * Math.exp(-z / 700), S: 34.7 + 0.5 * Math.exp(-z / 400) };
}
export const ambientSigma = (z) => { const a = ambient(z); return sigma(a.T, a.S); };
export const ambientDensity = (z) => { const a = ambient(z); return density(a.T, a.S, z); };

/** Parcel minus surrounding water at the same depth; the pressure term is identical and cancels. */
export const buoyancyDensity = (T, S, z) => density(T, S, z) - ambientDensity(z);

/** Depth where the parcel's potential density equals the column's (0 = floats, ZMAX = sinks to the floor). */
export function neutralDepth(T, S) {
  const s = sigma(T, S);
  if (s <= ambientSigma(0)) return 0;
  if (s >= ambientSigma(ZMAX)) return ZMAX;
  let lo = 0, hi = ZMAX;
  for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (ambientSigma(mid) < s) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

/** One model step: speed ∝ density difference (positive = sinking), capped; never crosses the neutral depth. */
export function stepParcel(z, T, S, dt) {
  const db = buoyancyDensity(T, S, z);
  const w = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, K_MOVE * db));
  let zn = Math.max(0, Math.min(ZMAX, z + w * dt));
  if (Math.sign(buoyancyDensity(T, S, zn)) !== Math.sign(db) && db !== 0) zn = neutralDepth(T, S);
  return zn;
}
