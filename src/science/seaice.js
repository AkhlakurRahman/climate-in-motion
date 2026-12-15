// Sea ice (lecture 05 Cryosphere). Thermodynamics: slide 3 (bottom growth, conductive flux).
// Typical values, labelled as assumptions in the UI: k_i, ρ_i, L_f.
export const TF = -1.8;        // °C, freezing point of sea water (slide 3)
export const KI = 2.0;         // W m⁻¹ K⁻¹, thermal conductivity of sea ice
export const RHO_I = 917;      // kg m⁻³ (slide 2: ρ_i ≲ 1000)
export const LF = 3.34e5;      // J kg⁻¹, latent heat of fusion

/** Bottom growth rate (m s⁻¹): F_c + L_f ρ_i ḣ = 0, F_c = k_i (T_a − T_f)/h. Zero when T_a ≥ T_f. */
export function growthRate(h, Ta) {
  if (Ta >= TF) return 0;
  return (KI * (TF - Ta)) / (RHO_I * LF * h);
}

/** Advance thickness h (m) by dt (s) at constant air temperature. Exact solution of the slide-3 ODE:
 *  h² grows by 2 k_i (T_f − T_a) dt /(ρ_i L_f), so h ∝ √(freezing-degree time); valid from open water (h = 0). */
export function grow(h, Ta, dt) {
  if (Ta >= TF) return h;
  return Math.sqrt(h * h + (2 * KI * (TF - Ta) * dt) / (RHO_I * LF));
}

/** Illustrative surface melt above 0 °C (degree-day factor, m per K per day); not from the lecture. */
export const MELT_PER_K_DAY = 0.01;

/** One thermodynamic step: bottom growth below T_f, nothing between T_f and 0 °C, surface melt above 0 °C. */
export function step(h, Ta, dt) {
  if (Ta < TF) return grow(h, Ta, dt);
  if (Ta <= 0) return h;
  return Math.max(0, h - (MELT_PER_K_DAY * Ta * dt) / 86400);
}

// ---------------------------------------------------------------- dynamics: slides 6–7 (free drift)
export const RHO_W = 1000;     // kg m⁻³ (slide 6)
export const CW = 0.0055;      // water–ice drag (slide 6)
export const RHO_A = 1.3;      // kg m⁻³, cold polar air (assumption)
export const CA = 0.0012;      // air–ice drag (slide 6)
export const THETA_DEG = 20;   // ocean–ice turning angle, slide 6 range 0–34° (assumption within range)
const OMEGA = 7.2921e-5;

const coriolis = (lat) => 2 * OMEGA * Math.sin((lat * Math.PI) / 180);
const tauAir = (ua) => { const s = Math.hypot(ua[0], ua[1]); return [RHO_A * CA * s * ua[0], RHO_A * CA * s * ua[1]]; };
const turning = (p) => (Math.sign(p.lat) || 1) * (((p.theta ?? THETA_DEG) * Math.PI) / 180);

/** Net force per area (N m⁻²) of slide 7 with ∇·σ = 0 and the tilt term balancing a geostrophic current:
 *  τ_a + ρ_w C_w |u_o − u| R_θ(u_o − u) − m f k×(u − u_o); R_θ turns left by θ (θ < 0 in the south). */
export function balance(u, p) {
  const m = RHO_I * p.h, f = coriolis(p.lat), th = turning(p), ta = tauAir(p.ua);
  const r = [p.uo[0] - u[0], p.uo[1] - u[1]], s = Math.hypot(r[0], r[1]);
  const c = Math.cos(th), sn = Math.sin(th);
  const to = [RHO_W * CW * s * (c * r[0] - sn * r[1]), RHO_W * CW * s * (sn * r[0] + c * r[1])];
  const v = [-r[0], -r[1]]; // u − u_o
  return [ta[0] + to[0] + m * f * v[1], ta[1] + to[1] - m * f * v[0]];
}

/** Steady free drift. With v = u − u_o (complex): τ_a = (ρ_w C_w |v| e^{iθ} + i m f) v; solve |v| by bisection. */
export function freeDrift(p) {
  const ta = tauAir(p.ua), T = Math.hypot(ta[0], ta[1]);
  if (T === 0) return { u: [p.uo[0], p.uo[1]], tauA: ta };
  const a = RHO_W * CW, b = RHO_I * p.h * coriolis(p.lat), th = turning(p);
  const lhs = (s) => s * Math.hypot(a * s * Math.cos(th), a * s * Math.sin(th) + b);
  let lo = 0, hi = Math.sqrt(T / a) + Math.abs(b) / a + 1;
  for (let i = 0; i < 200; i++) { const mid = (lo + hi) / 2; if (lhs(mid) < T) lo = mid; else hi = mid; }
  const s = (lo + hi) / 2;
  const dr = a * s * Math.cos(th), di = a * s * Math.sin(th) + b, d2 = dr * dr + di * di;
  const v = [(ta[0] * dr + ta[1] * di) / d2, (ta[1] * dr - ta[0] * di) / d2];
  return { u: [p.uo[0] + v[0], p.uo[1] + v[1]], tauA: ta };
}
