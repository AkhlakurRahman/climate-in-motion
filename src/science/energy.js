// Zero-dimensional energy balance (lecture 01 Basics II.2–II.4). Pure functions, SI units.
// Sign convention as in the lecture (Gregory et al. 2004): ΔR = F + λ ΔT, with λ < 0.

export const S0 = 1360;            // W m⁻², solar constant (lecture value)
export const ALBEDO = 0.3;         // planetary albedo (lecture value)
export const SIGMA = 5.670374419e-8; // W m⁻² K⁻⁴, Stefan–Boltzmann constant
export const CO2_REF = 280;        // ppm, pre-industrial reference C₀
export const CO2_TODAY = 420;      // ppm, rounded recent global mean (illustrative "today")
export const FORCING_COEFF = 5.35; // W m⁻², Myhre et al. (1998) simplified expression
export const F2X = FORCING_COEFF * Math.log(2); // ≈ 3.71 W m⁻² for doubled CO₂
// Assumption (labelled in the UI): net feedback parameter giving ECS ≈ 3 K, near the IPCC AR6 best estimate.
export const LAMBDA = -1.25;       // W m⁻² K⁻¹
// Assumption: effective heat capacity of a 100 m ocean mixed layer, ρ c_p h.
export const RHO_SEAWATER = 1025;  // kg m⁻³
export const CP_SEAWATER = 3990;   // J kg⁻¹ K⁻¹
export const MIXED_LAYER_DEPTH = 100; // m
export const HEAT_CAPACITY = RHO_SEAWATER * CP_SEAWATER * MIXED_LAYER_DEPTH; // J m⁻² K⁻¹
export const SECONDS_PER_YEAR = 365.25 * 86400;

export const discArea = (R) => Math.PI * R * R;
export const sphereArea = (R) => 4 * Math.PI * R * R;
export const meanInsolation = (s0 = S0) => s0 / 4;
export const absorbedSolar = (s0 = S0, albedo = ALBEDO) => ((1 - albedo) * s0) / 4;
export const emissionTemperature = (flux) => Math.pow(flux / SIGMA, 0.25);

export function co2Forcing(c, c0 = CO2_REF) {
  if (!(c > 0) || !(c0 > 0)) throw new RangeError('CO₂ concentration must be positive');
  if (c === c0) return 0;
  return FORCING_COEFF * Math.log(c / c0);
}

export function totalForcing({ co2 = CO2_REF, aerosol = 0 } = {}) {
  if (aerosol > 0) throw new RangeError('aerosol term is illustrative cooling and must be ≤ 0');
  return co2Forcing(co2) + aerosol;
}

function checkLambda(lambda) {
  if (!(lambda < 0)) throw new RangeError('feedback parameter λ must be negative (stable climate)');
}

export function equilibriumWarming(F, lambda = LAMBDA) {
  checkLambda(lambda);
  return F === 0 ? 0 : -F / lambda;
}

export const imbalance = (F, T, lambda = LAMBDA) => F + lambda * T;
export const outgoingLongwave = (F, T, lambda = LAMBDA) => absorbedSolar() - imbalance(F, T, lambda);

export function timescaleYears(C = HEAT_CAPACITY, lambda = LAMBDA) {
  checkLambda(lambda);
  return C / -lambda / SECONDS_PER_YEAR;
}

// Exact solution of C dT/dt = F + λT over dt years (stable for any step size).
export function stepTemperature(T, F, dtYears, { C = HEAT_CAPACITY, lambda = LAMBDA } = {}) {
  const Teq = equilibriumWarming(F, lambda);
  const k = Math.exp(-dtYears / timescaleYears(C, lambda));
  const next = Teq + (T - Teq) * k;
  return Teq === 0 && T === 0 ? 0 : next;
}

/** segments: [{ years, co2, aerosol }]; returns [{ t, T, R, F, Teq }] */
export function simulate(segments, dt = 1, opts = {}) {
  const lambda = opts.lambda ?? LAMBDA;
  let t = 0, T = opts.T0 ?? 0;
  const out = [{ t, T, R: imbalance(totalForcing(segments[0]), T, lambda), F: totalForcing(segments[0]), Teq: equilibriumWarming(totalForcing(segments[0]), lambda) }];
  for (const seg of segments) {
    const F = totalForcing(seg);
    const n = Math.round(seg.years / dt);
    for (let i = 0; i < n; i++) {
      T = stepTemperature(T, F, dt, opts);
      t += dt;
      out.push({ t, T, R: imbalance(F, T, lambda), F, Teq: equilibriumWarming(F, lambda) });
    }
  }
  return out;
}
