// Ice sheet & sea level.
// Sea-level equivalent (SLE): 05 Cryosphere slide 13. Thermosteric rise and the 1990s budget: 04 Ocean thermodynamics slide 5.
import { ALPHA as A_DENSITY, RHO0 } from './density.js';

export const R_E = 6.371e6;                      // m, Earth radius
export const A_O = 0.7 * 4 * Math.PI * R_E ** 2; // m², ocean area (slide 13: 70 % · 4πR_E² ≈ 3.6·10¹⁴ m²)
export const RHO_W = 1000;                       // kg m⁻³, fresh (melt) water (slide 13)
export const RHO_SEA = RHO0;                     // kg m⁻³, sea water (same ρ₀ as the density chapter)
export const ALPHA = A_DENSITY;                  // K⁻¹, thermal expansion (same α as the density chapter)
export const CP = 3990;                          // J kg⁻¹ K⁻¹, sea water (same as the energy chapter)
const GT = 1e12;                                 // kg per Gt

/** Sea-level change (m) when a mass Δm (kg) of grounded land ice melts into the ocean: Δh = Δm/(ρ_w A_o). Negative Δm (gain) lowers the sea. */
export const sleFromMassLoss = (dm) => dm / (RHO_W * A_O);

/** Sea-level equivalent of 1 Gt of land ice, in mm (≈ 0.0028 mm, so 1000 Gt ≈ 2.8 mm). */
export const mmPerGt = () => sleFromMassLoss(GT) * 1000;

/** Surface + dynamic mass balance of an ice sheet, Gt/yr: snowfall (accumulation) − surface melt (ablation) − calving. */
export const massBalance = ({ acc, melt, calving }) => acc - melt - calving;

/** Sea-level rate from an ice-sheet budget, mm/yr (mass lost → sea rises). */
export const seaLevelRateMmPerYr = (b) => -massBalance(b) * mmPerGt();

/** Floating ice (sea ice, ice shelves) already displaces its own mass of sea water (Archimedes).
 *  Melting it adds only the fresh-vs-salt volume difference: Δh = m (1/ρ_fresh − 1/ρ_sea)/A_o (m). */
export const floatingMeltRise = (m, { rhoSea = RHO_SEA, rhoFresh = RHO_W } = {}) =>
  (m * (1 / rhoFresh - 1 / rhoSea)) / A_O;

/** Expansion efficiency ε = Δh/ΔH = α/(ρ c_p A_o), m per J of ocean heat uptake (04 slide 5: ε ≈ 0.12·10⁻²⁴ m J⁻¹). */
export const expansionEfficiency = () => ALPHA / (RHO_SEA * CP * A_O);

/** Thermosteric sea-level change (m) for a global ocean heat uptake ΔH (J). */
export const thermostericRise = (dH) => expansionEfficiency() * dH;

/** Lecture budget since the 1990s, mm/yr (04 Ocean thermodynamics slide 5; Zanna et al. 2019, IPCC SROCC 2019). */
export const LECTURE_BUDGET = Object.freeze({ total: 3.2, greenland: 0.4, antarctica: 0.3, glaciers: 0.6 });

/** Split a total rate into ice sheets, glaciers and the thermosteric remainder (mm/yr). */
export function budget({ total, greenland, antarctica, glaciers }) {
  const iceSheets = greenland + antarctica;
  return { total, iceSheets, glaciers, thermosteric: total - iceSheets - glaciers };
}
