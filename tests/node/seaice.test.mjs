// M10 · Sea ice (lecture 05 Cryosphere): bottom growth (slide 3) and free drift (slides 6–7).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../../src/science/seaice.js';

const DAY = 86400;

test('bottom growth follows slide 3: dh/dt = −k_i (T_a − T_f)/(ρ_i L_f h), T_f = −1.8 °C', () => {
  assert.equal(I.TF, -1.8);
  const r = I.growthRate(0.5, -21.8);
  assert.ok(Math.abs(r - (I.KI * 20) / (I.RHO_I * I.LF * 0.5)) < 1e-15, String(r));
});

test('no growth when the air is at or above the freezing point of sea water', () => {
  assert.equal(I.growthRate(1, I.TF), 0);
  assert.equal(I.growthRate(1, 0), 0);
  assert.equal(I.growthRate(1, 5), 0);
});

test('Stefan law: h² − h₀² = 2 k_i FDD/(ρ_i L_f), so h grows like √t, independent of step size', () => {
  const Ta = -20, days = 120;
  const fdd = (I.TF - Ta) * days * DAY; // K s
  const exact = Math.sqrt(0.1 ** 2 + (2 * I.KI * fdd) / (I.RHO_I * I.LF));
  for (const stepDays of [0.1, 1, 30]) {
    let h = 0.1;
    for (let i = 0, n = Math.round(days / stepDays); i < n; i++) h = I.grow(h, Ta, stepDays * DAY);
    assert.ok(Math.abs(h - exact) < 1e-9, `${stepDays} d: ${h} vs ${exact}`);
  }
  // √t from open water: 4× the time → 2× the thickness
  const h1 = I.grow(0, Ta, 30 * DAY), h4 = I.grow(0, Ta, 120 * DAY);
  assert.ok(Math.abs(h4 / h1 - 2) < 1e-12);
});

test('thicker ice grows slower, colder air grows ice faster', () => {
  assert.ok(I.growthRate(2, -20) < I.growthRate(0.5, -20));
  assert.ok(I.growthRate(1, -30) > I.growthRate(1, -10));
  const thin = I.grow(0.2, -20, 10 * DAY) - 0.2, thick = I.grow(2, -20, 10 * DAY) - 2;
  assert.ok(thin > thick && thick > 0);
});

test('melt season: above 0 °C the ice thins (illustrative degree-day melt), never below zero; between T_f and 0 °C nothing changes', () => {
  const h1 = I.step(1.5, 2, 10 * DAY);
  assert.ok(Math.abs(h1 - (1.5 - I.MELT_PER_K_DAY * 2 * 10)) < 1e-12, String(h1));
  assert.equal(I.step(0.05, 5, 30 * DAY), 0);
  assert.equal(I.step(1.2, -1, 30 * DAY), 1.2);
  assert.equal(I.step(1.2, I.TF, 30 * DAY), 1.2);
  assert.equal(I.step(0.4, -15, 5 * DAY), I.grow(0.4, -15, 5 * DAY));
});

// ---- free drift: 0 = τ_a + τ_o − m f k×(u − u_o)   (slide 7 with ∇·σ = 0; sea-surface tilt balances a geostrophic current)
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const norm = (a) => Math.hypot(a[0], a[1]);
const angleDeg = (a, b) => (Math.atan2(cross(a, b), a[0] * b[0] + a[1] * b[1]) * 180) / Math.PI; // + = b left of a

test('free drift limiting cases: calm → at rest; no rotation and no turning → along the wind at √(ρ_aC_a/ρ_wC_w) of its speed', () => {
  assert.deepEqual(I.freeDrift({ ua: [0, 0], uo: [0, 0], h: 1, lat: 80 }).u, [0, 0]);
  const r = I.freeDrift({ ua: [10, 0], uo: [0, 0], h: 1, lat: 0, theta: 0 });
  const k = Math.sqrt((I.RHO_A * I.CA) / (I.RHO_W * I.CW));
  assert.ok(Math.abs(r.u[0] - 10 * k) < 1e-9 && Math.abs(r.u[1]) < 1e-12, JSON.stringify(r.u));
  assert.ok(k > 0.01 && k < 0.03, `wind factor ${k}`);
});

test('free drift: Northern Hemisphere ice moves to the right of the wind, Southern Hemisphere to the left, same speed', () => {
  const n = I.freeDrift({ ua: [0, 10], uo: [0, 0], h: 1.5, lat: 80 });
  const s = I.freeDrift({ ua: [0, 10], uo: [0, 0], h: 1.5, lat: -80 });
  const an = angleDeg([0, 10], n.u), as = angleDeg([0, 10], s.u);
  assert.ok(an < -5 && an > -60, `NH ${an}`);
  assert.ok(Math.abs(as + an) < 1e-9, `SH ${as} mirrors NH ${an}`);
  assert.ok(Math.abs(norm(n.u) - norm(s.u)) < 1e-12);
});

test('free drift: with no wind the ice moves with the ocean current', () => {
  const r = I.freeDrift({ ua: [0, 0], uo: [0.05, -0.02], h: 2, lat: 75 });
  assert.ok(Math.abs(r.u[0] - 0.05) < 1e-12 && Math.abs(r.u[1] + 0.02) < 1e-12);
});

test('free drift satisfies the slide-7 force balance and the slide-7 scales (τ_a ~ 10⁻¹ N m⁻², u ~ 0.1 m s⁻¹)', () => {
  const p = { ua: [8, 6], uo: [0.03, 0.01], h: 1, lat: 78 };
  const r = I.freeDrift(p);
  const res = I.balance(r.u, p);
  assert.ok(norm(res) < 1e-9, `residual ${res}`);
  assert.ok(norm(r.tauA) > 0.05 && norm(r.tauA) < 0.5, `τa ${norm(r.tauA)}`);
  assert.ok(norm(r.u) > 0.05 && norm(r.u) < 0.5, `u ${norm(r.u)}`);
});
