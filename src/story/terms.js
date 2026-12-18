// Equation explainer: what every symbol in every Equation drawer means, its live value in the
// running model (when it has one) and what happens when it changes ("fx").
// v(d, c) gets the scene's debug() state d and the chain values c, and returns display text.
// LINKS: what each arrow of the cause → effect chain does (one short verb phrase per link).
import * as E from '../science/energy.js';
import * as K from '../science/ekman.js';
import * as D from '../science/density.js';
import * as I from '../science/seaice.js';
import * as S from '../science/icesheet.js';

const sg = (x, n = 2) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(n);
const num = (x, n = 2) => (x < 0 ? '−' : '') + Math.abs(x).toFixed(n);
const sci = (x, n = 2) => { if (x === 0) return '0'; const e = Math.floor(Math.log10(Math.abs(x))); return `${num(x / 10 ** e, n)}×10${sup(e)}`; };
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const sup = (e) => String(e).split('').map((ch) => SUP[ch]).join('');
const f = (lat) => K.coriolis(lat);
const sigmaOf = (T, Sal) => D.sigma(T, Sal);

export const LINKS = {
  earth: ['warm the globe', 'polar feedbacks amplify', 'ratio of the two'],
  energy: ['traps infrared', 'less heat escapes', 'heats the ocean', 'warmer Earth radiates more'],
  ocean: ['meets Earth’s rotation', 'turns layer by layer', 'adds up to'],
  density: ['set', 'compared with water around', 'sinks if +, rises if −', 'stops at'],
  stommel: ['freshens', 'lightens polar water', 'drives', 'carries salt north'],
  seaice: ['pulls heat up', 'freezes water at the base', 'thickens the ice', 'heavier ice turns more'],
  icesheet: ['minus', 'equals', 'loss raises the sea', 'adds up over time'],
};

/** Keyed by "chapter/beat". Each term: { s: symbol, name, v?: (d, c) => text, fx?: what a change does }. */
export const TERMS = {
  'earth/anomaly': [
    { s: 'global ΔT', name: 'global-mean temperature anomaly this year', v: (d, c) => c[1], fx: 'the single number reported in the news' },
    { s: 'T′', name: 'one box’s anomaly: this year minus its own 1951–1980 mean', v: (d) => (d.leipzig == null ? undefined : `Leipzig box ${sg(d.leipzig)} K`), fx: 'red box = warmer than it used to be there' },
    { s: 'φ', name: 'latitude of the box centre', fx: '0° at the equator, 90° at the poles' },
    { s: 'cos φ', name: 'area weight: boxes shrink toward the poles', fx: 'a box at 60° counts half as much as one at the equator' },
    { s: 'Σ', name: 'sum over boxes that have measurements', fx: 'grey hatched boxes are left out, not counted as zero' },
  ],
  'earth/arctic': [
    { s: 'ΔT', name: 'equilibrium warming', v: (d, c) => `Arctic now ${c[2]}`, fx: 'bigger where feedbacks are stronger' },
    { s: 'F', name: 'radiative forcing (extra energy kept)', fx: 'roughly the same everywhere for CO₂' },
    { s: 'λ', name: 'net feedback parameter, W m⁻² K⁻¹ (negative = stable)', fx: 'closer to zero → more warming for the same F' },
    { s: 'λ_Planck', name: 'a warmer surface radiates more (≈ −3.2, IPCC AR6)', fx: 'the main brake on warming' },
    { s: 'λ_water vapour + λ_lapse rate', name: 'warmer air holds more water vapour; vertical warming pattern (together ≈ +1.3)', fx: 'lapse rate amplifies in the Arctic, where warming hugs the surface' },
    { s: 'λ_albedo', name: 'melting snow and sea ice darken the surface (≈ +0.35)', fx: 'strongest at high latitudes → Arctic amplification' },
    { s: 'λ_clouds', name: 'cloud changes (≈ +0.4, the most uncertain term)', fx: 'sets most of the uncertainty in climate sensitivity' },
  ],
  'energy/disc': [
    { s: 'S₀', name: 'solar constant: sunlight on a surface facing the Sun', fx: '1360 W m⁻² at Earth’s distance' },
    { s: 'S₀/4', name: 'average over the whole sphere', v: (d) => `${Math.round(d.spread * 100)} % wrapped → ${(1360 / (1 + 3 * d.spread)).toFixed(0)} W m⁻²`, fx: 'disc π R² catches it, sphere 4 π R² shares it' },
    { s: 'α', name: 'planetary albedo: fraction reflected (0.3)', fx: 'higher α → less sunlight absorbed → cooler' },
    { s: '(1 − α) S₀/4', name: 'sunlight absorbed per m², averaged over Earth', v: () => `${E.absorbedSolar().toFixed(0)} W m⁻²`, fx: 'in balance, Earth emits the same as infrared' },
  ],
  'energy/double': [
    { s: 'F_CO₂', name: 'CO₂ radiative forcing', v: (d) => `${sg(E.co2Forcing(d.co2))} W m⁻²`, fx: 'positive → planet gains energy' },
    { s: 'C', name: 'CO₂ concentration', v: (d) => `${d.co2} ppm`, fx: 'raise C → F grows' },
    { s: '280 ppm', name: 'pre-industrial reference C₀', fx: 'C = C₀ gives F = 0' },
    { s: 'ln', name: 'natural logarithm', fx: 'each doubling adds the same +3.71 W m⁻² (280→560 = 560→1120)' },
    { s: '5.35', name: 'fitted coefficient, W m⁻² (Myhre et al. 1998)' },
  ],
  'energy/delay': [
    { s: 'C', name: 'heat capacity of a 100 m ocean layer, J m⁻² K⁻¹', v: () => `${sci(E.HEAT_CAPACITY)} J m⁻² K⁻¹`, fx: 'bigger C → slower warming, same final value' },
    { s: 'dΔT/dt', name: 'warming rate right now', v: (d) => `${sg(((d.F + E.LAMBDA * d.T) / E.HEAT_CAPACITY) * E.SECONDS_PER_YEAR, 3)} K per year`, fx: 'largest just after a change, then fades' },
    { s: 'F', name: 'total forcing', v: (d) => `${sg(d.F)} W m⁻²`, fx: 'the push that starts the warming' },
    { s: 'λ ΔT', name: 'extra heat a warmer planet sheds (λ < 0)', v: (d) => `${sg(E.LAMBDA * d.T)} W m⁻²`, fx: 'grows as ΔT grows and cancels F at equilibrium' },
    { s: 'ρ c_p h', name: 'seawater density × specific heat × layer depth', fx: '1025 kg m⁻³ × 3990 J kg⁻¹ K⁻¹ × 100 m' },
    { s: 'τ = C/|λ|', name: 'e-folding time of the response', v: () => `${E.timescaleYears().toFixed(1)} years`, fx: 'after τ the gap to equilibrium is down to 37 %' },
  ],
  'energy/balance': [
    { s: 'ΔR', name: 'energy imbalance at the top of the atmosphere', v: (d) => `${sg(d.R)} W m⁻²`, fx: 'positive → planet still gaining heat' },
    { s: 'F', name: 'total forcing', v: (d) => `${sg(d.F)} W m⁻²`, fx: 'raise F → ΔT_eq rises in proportion' },
    { s: 'λ', name: 'net feedback parameter (assumption)', v: () => `${E.LAMBDA} W m⁻² K⁻¹`, fx: 'closer to zero → more warming per W m⁻²' },
    { s: 'ΔT', name: 'warming now', v: (d) => `${sg(d.T)} K`, fx: 'creeps toward ΔT_eq' },
    { s: 'ΔT_eq', name: 'equilibrium warming, where ΔR = 0', v: (d) => `${sg(d.Teq)} K`, fx: 'reached only after several τ' },
  ],
  'energy/aerosol': [
    { s: 'F', name: 'total forcing', v: (d) => `${sg(d.F)} W m⁻²`, fx: 'what the temperature responds to' },
    { s: 'F_CO₂', name: 'CO₂ forcing (warming)', v: (d) => `${sg(E.co2Forcing(d.co2))} W m⁻²` },
    { s: 'F_aerosol', name: 'aerosol forcing: reflected sunlight (illustrative)', v: (d) => `${sg(d.aerosol, 1)} W m⁻²`, fx: 'more negative → hides part of the CO₂ warming' },
  ],
  'ocean/wind': [
    { s: 'τ', name: 'wind stress: the push of the wind on each m² of sea', v: (d) => `${d.tau.toFixed(3)} N m⁻²`, fx: 'drives everything below' },
    { s: 'U', name: 'wind speed 10 m above the sea', v: (d) => `${d.speed} m s⁻¹`, fx: 'double U → four times τ' },
    { s: 'ρ_air', name: 'air density', fx: '1.22 kg m⁻³' },
    { s: 'C_D', name: 'drag coefficient (how rough the sea is)', fx: '1.3×10⁻³, held constant here' },
  ],
  'ocean/spiral': [
    { s: '|v(z)|', name: 'current speed at depth z', v: (d) => (d.valid && d.levels?.length > 1 ? `${(d.levels[1].speed * 100).toFixed(1)} cm s⁻¹ at ${d.levels[1].z} m` : undefined), fx: 'shrinks with depth' },
    { s: 'V₀', name: 'surface current speed = τ / (ρ √(A_z |f|))', v: (d) => (d.valid && d.levels?.length ? `${(d.levels[0].speed * 100).toFixed(1)} cm s⁻¹` : undefined), fx: 'stronger wind → faster' },
    { s: 'z', name: 'depth below the surface' },
    { s: 'D', name: 'decay depth: speed falls to 37 % and turns 1 radian (57°)', v: (d) => (d.valid ? `${d.D.toFixed(0)} m` : undefined), fx: 'more mixing (A_z) → deeper layer' },
    { s: 'A_z', name: 'vertical eddy viscosity: how well layers drag each other (assumption)', fx: `${K.AZ} m² s⁻¹` },
    { s: 'f', name: 'Coriolis parameter = 2Ω sin φ', v: (d) => (d.valid ? `${sci(f(d.lat))} s⁻¹` : '≈ 0'), fx: 'sign sets turning: right (N), left (S)' },
    { s: 'φ', name: 'latitude', v: (d) => `${Math.abs(d.lat)}°${d.lat > 0 ? 'N' : d.lat < 0 ? 'S' : ''}` },
  ],
  'ocean/transport': [
    { s: 'M', name: 'net Ekman transport: m³ s⁻¹ of water per metre of width across the flow', v: (d) => (d.valid && d.Mmag != null ? `${d.Mmag.toFixed(2)} m² s⁻¹` : undefined), fx: 'always 90° to the wind' },
    { s: 'τ', name: 'wind stress', v: (d) => `${d.tau.toFixed(3)} N m⁻²`, fx: 'double τ → double M' },
    { s: 'ρ', name: 'seawater density', fx: '1025 kg m⁻³' },
    { s: 'f', name: 'Coriolis parameter', v: (d) => (d.valid ? `${sci(f(d.lat))} s⁻¹` : '≈ 0'), fx: 'smaller f (lower latitude) → larger M; f → 0 breaks the balance' },
  ],
  'ocean/south': [
    { s: 'f', name: 'Coriolis parameter = 2Ω sin φ', v: (d) => (d.valid ? `${sci(f(d.lat))} s⁻¹` : '≈ 0'), fx: 'negative south of the equator → everything mirrors' },
    { s: 'Ω', name: 'Earth’s rotation rate', fx: '7.29×10⁻⁵ s⁻¹' },
    { s: 'φ', name: 'latitude', v: (d) => `${Math.abs(d.lat)}°${d.lat > 0 ? 'N' : d.lat < 0 ? 'S' : ''}`, fx: 'sin φ < 0 for φ < 0' },
  ],
  'density/parcel': [
    { s: 'ρ', name: 'density of the parcel', v: (d) => `${d.rho.toFixed(2)} kg m⁻³`, fx: 'compared with the water around it' },
    { s: 'ρ₀, T₀, S₀', name: 'reference state the formula is linearised about', fx: '1027 kg m⁻³ · 10 °C · 35 g kg⁻¹' },
    { s: 'α', name: 'thermal expansion: warmer water is lighter', fx: '1.67×10⁻⁴ per K' },
    { s: 'T', name: 'parcel temperature', v: (d) => `${d.T.toFixed(1)} °C`, fx: 'colder → denser' },
    { s: 'β', name: 'haline contraction: saltier water is denser', fx: '7.8×10⁻⁴ per g kg⁻¹' },
    { s: 'S', name: 'parcel salinity', v: (d) => `${d.S.toFixed(1)} g kg⁻¹`, fx: 'saltier → denser' },
    { s: 'γ', name: 'compressibility', fx: '4.39×10⁻¹⁰ per Pa' },
    { s: 'p', name: 'pressure from the water above', v: (d) => `${(D.pressure(d.z) / 1e6).toFixed(1)} MPa at ${d.z.toFixed(0)} m`, fx: 'deeper → denser, but equally for the neighbours' },
  ],
  'density/cool': [
    { s: '∂ρ/∂T', name: 'density change per 1 K of warming', v: () => `${(-D.RHO0 * D.ALPHA).toFixed(3)} kg m⁻³ K⁻¹`, fx: 'cool by 10 K → about +1.7 kg m⁻³' },
    { s: 'T', name: 'parcel temperature', v: (d) => `${d.T.toFixed(1)} °C` },
    { s: 'Δρ', name: 'parcel minus surrounding water', v: (d) => `${sg(d.drho)} kg m⁻³`, fx: 'positive → sinks, negative → rises' },
  ],
  'density/salt': [
    { s: '∂ρ/∂S', name: 'density change per 1 g kg⁻¹ of salt', v: () => `+${(D.RHO0 * D.BETA).toFixed(2)} kg m⁻³`, fx: 'add 1 g kg⁻¹ → as dense as cooling by ~5 K' },
    { s: 'S', name: 'parcel salinity', v: (d) => `${d.S.toFixed(1)} g kg⁻¹` },
    { s: 'Δρ', name: 'parcel minus surrounding water', v: (d) => `${sg(d.drho)} kg m⁻³`, fx: 'positive → sinks' },
  ],
  'density/pressure': [
    { s: 'p', name: 'pressure = weight of the water above', v: (d) => `${(D.pressure(d.z) / 1e6).toFixed(1)} MPa`, fx: '+1 MPa per ~100 m' },
    { s: 'g', name: 'gravity', fx: '9.81 m s⁻²' },
    { s: 'z', name: 'depth', v: (d) => `${d.z.toFixed(0)} m` },
    { s: 'ρ₀ γ', name: 'density gained per Pa of pressure', fx: '≈ +0.45 kg m⁻³ per MPa' },
    { s: 'σ', name: 'potential density anomaly: density brought to the surface, minus ρ₀', v: (d) => `parcel ${sg(sigmaOf(d.T, d.S))} kg m⁻³`, fx: 'pressure removed, so parcel and water compare fairly' },
    { s: 'ρ_parcel − ρ_water', name: 'buoyancy: the only thing that moves the parcel', v: (d) => `${sg(d.drho)} kg m⁻³`, fx: 'the γ p term is the same for both and cancels' },
  ],
  'density/neutral': [
    { s: 'σ_parcel(T, S)', name: 'parcel’s potential density anomaly', v: (d) => `${sg(sigmaOf(d.T, d.S))} kg m⁻³`, fx: 'set only by T and S' },
    { s: 'σ_water(z)', name: 'the column’s potential density at depth z', v: (d) => `${sg(D.ambientSigma(d.z))} kg m⁻³ at ${d.z.toFixed(0)} m`, fx: 'increases with depth (stable stratification)' },
    { s: 'z*', name: 'neutral depth, where the two match', v: (d) => `${d.neutral.toFixed(0)} m`, fx: 'denser parcel → deeper z*' },
  ],
  'stommel/boxes': [
    { s: 'q', name: 'overturning strength (positive = sinking in the polar box)', v: (d) => `${sg(d.qSv, 1)} Sv`, fx: '1 Sv = 10⁶ m³ of water per second' },
    { s: 'k', name: 'flow constant: how much flow one unit of density difference drives', fx: 'model parameter (assumption)' },
    { s: 'ρ₁ − ρ₂', name: 'polar minus tropical density', v: (d, c) => c[2], fx: 'denser pole → stronger q' },
    { s: 'α, β', name: 'thermal expansion and haline contraction (as in chapter 4)' },
    { s: 'T₁, T₂', name: 'polar and tropical temperature', v: (d) => `${d.T1.toFixed(1)} °C · ${d.T2.toFixed(1)} °C`, fx: 'bigger T₂ − T₁ → stronger q' },
    { s: 'S₁, S₂', name: 'polar and tropical salinity', v: (d) => `${d.S1.toFixed(2)} · ${d.S2.toFixed(2)} g kg⁻¹`, fx: 'bigger S₂ − S₁ → weaker q' },
  ],
  'stommel/thermal': [
    { s: 'β = 0', name: 'salt switched off: only temperature sets density' },
    { s: 'α (T₂ − T₁)', name: 'thermal density contrast', v: (d) => `T₂ − T₁ = ${(d.T2 - d.T1).toFixed(1)} K`, fx: 'pole colder → denser → sinks there' },
    { s: 'q', name: 'overturning', v: (d) => `${sg(d.qSv, 1)} Sv`, fx: 'positive: poleward at the surface' },
  ],
  'stommel/saline': [
    { s: 'α = 0', name: 'temperature switched off: only salt sets density' },
    { s: 'β (S₂ − S₁)', name: 'haline density contrast', v: (d) => `S₂ − S₁ = ${(d.S2 - d.S1).toFixed(2)} g kg⁻¹`, fx: 'tropics saltier → denser → sinking moves to the tropics' },
    { s: 'q', name: 'overturning', v: (d) => `${sg(d.qSv, 1)} Sv`, fx: 'negative: the loop runs backwards' },
  ],
  'stommel/fresh': [
    { s: 'H', name: 'freshwater input to the polar box (rain, rivers, melt)', v: (d) => `${sg(d.HSv, 2)} Sv`, fx: 'more H → polar box fresher and lighter' },
    { s: 'dS₁/dt', name: 'how fast polar salinity changes', fx: 'zero once the two terms cancel' },
    { s: '|q| (S₂ − S₁)', name: 'salt the overturning carries to the pole', v: (d, c) => c[4], fx: 'weaker q → less salt delivered → even fresher pole' },
    { s: 'S₁ + S₂', name: 'total salt: conserved', v: (d) => `${(d.S1 + d.S2).toFixed(3)} g kg⁻¹`, fx: 'fresh water only moves salt around' },
  ],
  'stommel/tip': [
    { s: 'E', name: 'freshwater forcing in scaled units', v: (d) => `${d.E.toFixed(3)}`, fx: 'above 1/4 the strong thermal loop no longer exists' },
    { s: 'x', name: 'salt’s share of the density contrast, βΔS / (αΔT)', v: (d) => `${d.x.toFixed(3)}`, fx: 'x < ½ thermal loop · x > 1 reversed' },
    { s: 'ΔS, ΔT', name: 'tropical minus polar salinity and temperature', v: (d) => `${(d.S2 - d.S1).toFixed(2)} g kg⁻¹ · ${(d.T2 - d.T1).toFixed(1)} K` },
    { s: 'E = x |1 − x|', name: 'steady states: where salt in from H equals salt carried by q', fx: 'two solutions → two stable states → hysteresis' },
  ],
  'seaice/freeze': [
    { s: 'F_c', name: 'heat conducted up through the ice', v: (d) => `${d.fc.toFixed(1)} W m⁻²`, fx: 'more heat out → faster freezing' },
    { s: 'k_i', name: 'thermal conductivity of sea ice', fx: '2.0 W m⁻¹ K⁻¹' },
    { s: 'T_a', name: 'air (ice-surface) temperature', v: (d) => `${d.Ta.toFixed(1)} °C`, fx: 'colder air → bigger F_c' },
    { s: 'T_f', name: 'freezing point of sea water', fx: '−1.8 °C at the ice base' },
    { s: 'h', name: 'ice thickness', v: (d) => `${d.h.toFixed(2)} m`, fx: 'thicker → less heat gets through' },
    { s: 'L_f ρ_i', name: 'latent heat per m³ of ice: energy to freeze it', fx: '3.34×10⁵ J kg⁻¹ × 917 kg m⁻³' },
    { s: 'ḣ', name: 'growth rate at the base', v: (d) => `${sg(d.cmDay)} cm per day`, fx: '∝ (T_f − T_a)/h' },
  ],
  'seaice/thick': [
    { s: 'h, h₀', name: 'thickness now and at the start', v: (d) => `h = ${d.h.toFixed(2)} m` },
    { s: '∫ (T_f − T_a) dt', name: 'freezing-degree days: how cold, for how long', v: (d) => `${d.fdd.toFixed(0)} K·d`, fx: '4× the freezing-degree days → only 2× the thickness' },
    { s: '2 k_i / (ρ_i L_f)', name: 'conductivity over latent heat per m³', fx: 'sets the growth constant' },
    { s: 'h ∝ √t', name: 'thickness grows like the square root of time', fx: 'because growth rate ∝ 1/h' },
  ],
  'seaice/drift': [
    { s: 'ρ_a C_a |u_a| u_a', name: 'air stress: the wind’s push on the floe', v: (d) => `${(I.RHO_A * I.CA * Math.hypot(...d.wind) ** 2).toFixed(3)} N m⁻²`, fx: 'double the wind → 4× the push' },
    { s: 'u_a', name: 'wind velocity', v: (d) => `${Math.hypot(...d.wind).toFixed(0)} m s⁻¹` },
    { s: 'u', name: 'ice drift velocity', v: (d) => `${d.speed.toFixed(2)} m s⁻¹ (${(100 * d.speed / Math.max(1e-9, Math.hypot(...d.wind))).toFixed(1)} % of wind)`, fx: 'grows until water drag balances the wind' },
    { s: 'ρ_w C_w |u_o − u| R_θ(u_o − u)', name: 'water drag on the moving floe, turned by θ', fx: 'opposes the drift; faster drift → much more drag' },
    { s: 'u_o', name: 'ocean current under the ice', fx: 'zero here' },
    { s: 'm f k × (u − u_o)', name: 'Coriolis force on the ice mass m = ρ_i h', v: (d) => `m = ${(I.RHO_I * d.h).toFixed(0)} kg m⁻²`, fx: 'thicker ice → turned further from the wind' },
    { s: '∇·σ', name: 'internal stress between floes', fx: 'zero in free drift (no pressing floes)' },
  ],
  'seaice/south': [
    { s: 'f', name: 'Coriolis parameter = 2Ω sin φ', v: (d) => `${sci(f(d.lat))} s⁻¹`, fx: 'negative in the south' },
    { s: 'θ', name: 'turning angle of the water drag (20° here)', fx: 'θ → −θ in the south' },
    { s: 'drift side', name: 'which way the floe is deflected', v: (d) => `${Math.abs(d.angle).toFixed(0)}° ${d.angle < 0 ? 'right' : 'left'} of the wind`, fx: 'right (N), left (S)' },
  ],
  'icesheet/balance': [
    { s: 'dM/dt', name: 'mass balance: net gain (+) or loss (−) of ice', v: (d) => `${sg(d.balance, 0)} Gt yr⁻¹`, fx: 'negative → the sea rises' },
    { s: 'accumulation', name: 'snowfall turned to ice', v: (d) => `+${d.acc.toFixed(0)} Gt yr⁻¹` },
    { s: 'melt', name: 'surface melt running off to the sea', v: (d) => `−${d.melt.toFixed(0)} Gt yr⁻¹` },
    { s: 'calving', name: 'icebergs breaking off at the front', v: (d) => `−${d.calving.toFixed(0)} Gt yr⁻¹` },
  ],
  'icesheet/melt': [
    { s: 'Δh', name: 'sea-level rise from land ice', v: (d) => `${sg(d.slIce)} mm`, fx: 'grows while dM/dt < 0' },
    { s: 'Δm', name: 'mass of land ice lost', v: (d) => `${num(-d.massGt, 0)} Gt`, fx: '1 Gt = 10¹² kg' },
    { s: 'ρ_w', name: 'density of meltwater', fx: '1000 kg m⁻³' },
    { s: 'A_o', name: 'ocean area (70 % of Earth)', v: () => `${(S.A_O / 1e14).toFixed(2)}×10¹⁴ m²`, fx: 'a big area → thin layer: 1000 Gt ≈ 2.8 mm' },
  ],
  'icesheet/float': [
    { s: 'm', name: 'mass of floating shelf ice melted', v: (d) => `${d.shelfMeltedGt.toFixed(0)} Gt` },
    { s: '1/ρ_fresh − 1/ρ_sea', name: 'meltwater is slightly lighter than the sea water it replaces', fx: 'only this small volume difference raises the sea' },
    { s: 'Δh', name: 'sea-level rise from floating ice', v: (d) => `${sg(d.slShelf, 3)} mm`, fx: `≈ ${(100 * (1 - S.RHO_W / S.RHO_SEA)).toFixed(1)} % of the same mass of land ice` },
  ],
  'icesheet/expand': [
    { s: 'Δh_w', name: 'thermosteric rise: the sea expands as it warms', v: (d) => `${sg(d.slThermo)} mm` },
    { s: 'ΔH', name: 'heat taken up by the ocean', v: (d) => `${sci(d.heatJ)} J`, fx: 'more heat → more rise' },
    { s: 'α', name: 'thermal expansion coefficient', fx: '1.67×10⁻⁴ per K' },
    { s: 'ρ c_p', name: 'heat needed to warm 1 m³ of sea water by 1 K', fx: '1027 × 3990 J m⁻³ K⁻¹' },
    { s: 'V, ΔT, A', name: 'ocean volume, its warming, its surface area', fx: 'α V ΔT is the extra volume, spread over A' },
    { s: 'ε', name: 'expansion efficiency: metres of rise per joule', v: () => `${(S.expansionEfficiency() * 1e24).toFixed(2)}×10⁻²⁴ m J⁻¹` },
  ],
  'icesheet/budget': [
    { s: '3.2', name: 'observed total rise since the 1990s, mm yr⁻¹' },
    { s: '0.4 + 0.3', name: 'Greenland + Antarctic ice sheets' },
    { s: '0.6', name: 'mountain glaciers' },
    { s: `${S.budget(S.LECTURE_BUDGET).thermosteric.toFixed(1)}`, name: 'remainder: mostly thermal expansion (plus small terms such as land water storage)' },
  ],
};

export const termsFor = (sceneId, beatId) => TERMS[`${sceneId}/${beatId}`] ?? null;
