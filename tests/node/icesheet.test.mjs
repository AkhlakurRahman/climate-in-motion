// M11 · Ice sheet & sea level. SLE: 05 Cryosphere slide 13. Thermosteric + budget: 04 Ocean thermodynamics slide 5.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../src/science/icesheet.js';

const GT = 1e12; // kg

test('ocean area follows slide 13: A_o = 0.7 · 4π R_E² ≈ 3.6·10¹⁴ m²', () => {
  assert.ok(Math.abs(S.A_O - 0.7 * 4 * Math.PI * 6.371e6 ** 2) < 1, String(S.A_O));
  assert.ok(S.A_O > 3.5e14 && S.A_O < 3.65e14);
  assert.equal(S.RHO_W, 1000);
});

test('sea-level equivalent: Δh = Δm/(ρ_w A_o), so 1000 Gt of melted land ice ≈ 2.8 mm (slide 13 rounds to 3 mm)', () => {
  const dh = S.sleFromMassLoss(1000 * GT); // m
  assert.ok(Math.abs(dh - (1000 * GT) / (S.RHO_W * S.A_O)) < 1e-15);
  assert.ok(dh * 1000 > 2.75 && dh * 1000 < 2.85, `${dh * 1000} mm`);
  assert.ok(Math.abs(S.mmPerGt() * 1000 - dh * 1000) < 1e-12);
});

test('signs: losing land ice raises the sea, gaining land ice lowers it, no change gives zero', () => {
  assert.ok(S.sleFromMassLoss(500 * GT) > 0);
  assert.ok(S.sleFromMassLoss(-500 * GT) < 0);
  assert.equal(S.sleFromMassLoss(0), 0);
  assert.equal(S.sleFromMassLoss(-500 * GT), -S.sleFromMassLoss(500 * GT));
});

test('mass balance = accumulation − melt − calving (Gt/yr); a negative balance raises the sea', () => {
  assert.equal(S.massBalance({ acc: 600, melt: 300, calving: 300 }), 0);
  assert.equal(S.massBalance({ acc: 600, melt: 550, calving: 300 }), -250);
  assert.ok(S.massBalance({ acc: 800, melt: 200, calving: 300 }) > 0);
  // −250 Gt/yr → +0.7 mm/yr
  const rate = S.seaLevelRateMmPerYr({ acc: 600, melt: 550, calving: 300 });
  assert.ok(Math.abs(rate - 250 * S.mmPerGt()) < 1e-12 && rate > 0.65 && rate < 0.75, String(rate));
  assert.ok(S.seaLevelRateMmPerYr({ acc: 800, melt: 200, calving: 300 }) < 0);
});

test('floating ice already displaces its own mass: melting it adds only the fresh-vs-salt volume difference (≈ 2.6 % of the grounded case), exactly zero for equal densities', () => {
  const m = 1000 * GT;
  assert.equal(S.floatingMeltRise(m, { rhoSea: 1000, rhoFresh: 1000 }), 0);
  const f = S.floatingMeltRise(m), g = S.sleFromMassLoss(m);
  assert.ok(f > 0 && f / g < 0.03, `ratio ${f / g}`);
  assert.ok(Math.abs(f / g - (1 - 1000 / S.RHO_SEA)) < 1e-12);
});

test('thermosteric rise: Δh = α ΔH/(ρ c_p A_o); expansion efficiency ε ≈ 0.12·10⁻²⁴ m J⁻¹ (04 slide 5)', () => {
  const eps = S.expansionEfficiency();
  assert.ok(Math.abs(eps - S.ALPHA / (S.RHO_SEA * S.CP * S.A_O)) < 1e-40);
  assert.ok(eps > 0.10e-24 && eps < 0.14e-24, String(eps));
  assert.ok(Math.abs(S.thermostericRise(1e24) - eps * 1e24) < 1e-15);
  assert.ok(S.thermostericRise(-1e23) < 0, 'ocean losing heat contracts');
  assert.equal(S.thermostericRise(0), 0);
});

test('lecture budget since the 1990s: 3.2 mm/yr = Greenland 0.4 + Antarctica 0.3 + glaciers 0.6 + thermosteric remainder 1.9', () => {
  const b = S.budget(S.LECTURE_BUDGET);
  assert.equal(S.LECTURE_BUDGET.total, 3.2);
  assert.ok(Math.abs(b.iceSheets - 0.7) < 1e-12);
  assert.ok(Math.abs(b.glaciers - 0.6) < 1e-12);
  assert.ok(Math.abs(b.thermosteric - 1.9) < 1e-12);
  assert.ok(Math.abs(b.iceSheets + b.glaciers + b.thermosteric - 3.2) < 1e-12);
  // Greenland 0.4 mm/yr corresponds to roughly 140 Gt/yr of mass loss
  const gt = 0.4 / S.mmPerGt();
  assert.ok(gt > 135 && gt < 150, String(gt));
});
