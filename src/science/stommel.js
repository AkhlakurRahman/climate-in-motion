// Stommel (1961) two-box thermohaline model as written in lecture 03 Ocean, slide 7.
// Box 1 = high latitudes (cold), box 2 = low latitudes (warm). ρi = ρ0(1 − αTi + βSi), q ∝ ρ1 − ρ2.
//   dT1/dt = (T1* − T1)/τT + |q|(T2 − T1)     dS1/dt = −H + |q|(S2 − S1)
//   dT2/dt = (T2* − T2)/τT − |q|(T2 − T1)     dS2/dt = +H − |q|(S2 − S1)
// The slide writes q for the q > 0 case; when the flow reverses the boxes still exchange water at rate |q|.
// τT = 0 means temperatures are held at the atmospheric T* (the slide's "temperature enforced by atmosphere").
// H is a virtual salt flux (g kg⁻¹ yr⁻¹): H > 0 freshens the high-latitude box (rain, rivers, melt).
import { ALPHA, BETA } from './density.js';

export const E_CRIT = 0.25;
const SEC_PER_YR = 3.156e7;

export function defaults() {
  const dTstar = 20;
  return { alpha: ALPHA, beta: BETA, k: 0.02 / (ALPHA * dTstar), dTstar, Tmid: 15, tauT: 0, H: 0, S0: 35, V: 2.84e16 };
}
export const Tstar = (p) => ({ T1: p.Tmid - p.dTstar / 2, T2: p.Tmid + p.dTstar / 2 });

/** q in yr⁻¹ (fraction of one box volume exchanged per year); positive = sinking in the high-latitude box. */
export const flow = (s, p) => p.k * (p.alpha * (s.T2 - s.T1) - p.beta * (s.S2 - s.S1));
export const toSv = (q, p) => (q * p.V) / SEC_PER_YR / 1e6;
export const freshwaterSv = (H, p) => (H * p.V) / p.S0 / SEC_PER_YR / 1e6;
export const HfromSv = (sv, p) => (sv * 1e6 * SEC_PER_YR * p.S0) / p.V;

function derivs(s, p) {
  const q = Math.abs(flow(s, p)), ts = Tstar(p);
  const dT = s.T2 - s.T1, dS = s.S2 - s.S1;
  const out = { S1: -p.H + q * dS, S2: p.H - q * dS, T1: 0, T2: 0 };
  if (p.tauT > 0) { out.T1 = (ts.T1 - s.T1) / p.tauT + q * dT; out.T2 = (ts.T2 - s.T2) / p.tauT - q * dT; }
  return out;
}
const add = (s, d, h) => ({ T1: s.T1 + d.T1 * h, T2: s.T2 + d.T2 * h, S1: s.S1 + d.S1 * h, S2: s.S2 + d.S2 * h });

/** RK4 step of dt years (sub-stepped to ≤ 0.5 yr). */
export function step(s, p, dt) {
  const n = Math.max(1, Math.ceil(Math.abs(dt) / 0.5)), h = dt / n;
  let x = p.tauT > 0 ? { ...s } : { ...s, ...Tstar(p) };
  for (let i = 0; i < n; i++) {
    const k1 = derivs(x, p), k2 = derivs(add(x, k1, h / 2), p), k3 = derivs(add(x, k2, h / 2), p), k4 = derivs(add(x, k3, h), p);
    x = { T1: x.T1 + (h / 6) * (k1.T1 + 2 * k2.T1 + 2 * k3.T1 + k4.T1), T2: x.T2 + (h / 6) * (k1.T2 + 2 * k2.T2 + 2 * k3.T2 + k4.T2),
      S1: x.S1 + (h / 6) * (k1.S1 + 2 * k2.S1 + 2 * k3.S1 + k4.S1), S2: x.S2 + (h / 6) * (k1.S2 + 2 * k2.S2 + 2 * k3.S2 + k4.S2) };
  }
  return x;
}

/** Non-dimensional forcing E = βH / (k α² ΔT*²) and salinity contrast x = βΔS / (αΔT). */
export const E_of = (H, p) => (p.beta * H) / (p.k * p.alpha ** 2 * p.dTstar ** 2);
export const H_of = (E, p) => (E * p.k * p.alpha ** 2 * p.dTstar ** 2) / p.beta;
export const xOf = (s, p) => (p.beta * (s.S2 - s.S1)) / (p.alpha * (s.T2 - s.T1));
export function fromX(x, p) {
  const dS = (x * p.alpha * p.dTstar) / p.beta;
  return { ...Tstar(p), S1: p.S0 - dS / 2, S2: p.S0 + dS / 2 };
}
export const presentDay = (p) => fromX(0, p);

/** Steady states for fixed temperatures: E = x|1 − x|; q/q_thermal = 1 − x. Stable where d(x|1−x|)/dx > 0. */
export function steadyStates(E) {
  const out = [];
  if (1 - 4 * E >= 0) {
    const r = Math.sqrt(1 - 4 * E);
    out.push({ x: (1 - r) / 2, branch: 'thermal', stable: true });
    if (E >= 0 && r > 0) out.push({ x: (1 + r) / 2, branch: 'thermal', stable: false });
  }
  if (E >= 0) out.push({ x: (1 + Math.sqrt(1 + 4 * E)) / 2, branch: 'saline', stable: true });
  return out.map((s) => ({ ...s, qRel: 1 - s.x }));
}

/** Analytic bifurcation diagram q/q_T against E (for plotting). */
export function bifurcationCurve(Emin = -0.1, Emax = 0.4, n = 121) {
  const thermalStable = [], thermalUnstable = [], saline = [];
  for (let i = 0; i < n; i++) {
    const E = Emin + ((Emax - Emin) * i) / (n - 1);
    for (const s of steadyStates(E)) (s.branch === 'saline' ? saline : s.stable ? thermalStable : thermalUnstable).push({ E, qRel: s.qRel });
  }
  thermalStable.push({ E: E_CRIT, qRel: 0.5 }); thermalUnstable.unshift({ E: E_CRIT, qRel: 0.5 });
  thermalStable.sort((a, b) => a.E - b.E); thermalUnstable.sort((a, b) => b.E - a.E);
  return { thermalStable, thermalUnstable, saline };
}

/** Quasi-static sweep of E up then down (each value held for `years`). */
export function hysteresis(p, { Emin = -0.06, Emax = 0.34, n = 41, years = 1500 } = {}) {
  const Es = Array.from({ length: n }, (_, i) => Emin + ((Emax - Emin) * i) / (n - 1));
  const qT = p.k * p.alpha * p.dTstar;
  let s = fromX(steadyStates(Emin)[0].x, p);
  const run = (list) => list.map((E) => { const pp = { ...p, H: H_of(E, p) }; for (let t = 0; t < years; t += 2) s = step(s, pp, 2); return { E, q: flow(s, p) / qT }; });
  const up = run(Es);
  const down = run([...Es].reverse());
  return { up, down };
}
