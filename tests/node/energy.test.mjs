import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../../src/science/energy.js';

const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} vs ${b} (±${eps})`);

test('geometry: sphere area is exactly 4x the intercepting disc', () => {
  for (const R of [1, 6.371e6]) near(E.sphereArea(R) / E.discArea(R), 4, 1e-12);
});

test('lecture values: S0/4 = 340, absorbed (1-α)S0/4 = 238, emission temperature ≈ 255 K', () => {
  assert.equal(E.S0, 1360);
  assert.equal(E.ALBEDO, 0.3);
  near(E.meanInsolation(E.S0), 340, 1e-9);
  near(E.absorbedSolar(E.S0, E.ALBEDO), 238, 1e-9);
  near(E.emissionTemperature(E.absorbedSolar(E.S0, E.ALBEDO)), 255, 0.6);
});

test('CO2 forcing: zero at the reference concentration', () => {
  assert.equal(E.co2Forcing(280), 0);
  assert.equal(E.co2Forcing(E.CO2_REF), 0);
});

test('CO2 forcing: sign follows the concentration change', () => {
  assert.ok(E.co2Forcing(420) > 0);
  assert.ok(E.co2Forcing(200) < 0);
});

test('CO2 forcing: doubling gives 5.35 ln 2 = 3.71 W/m2 and is logarithmic', () => {
  near(E.co2Forcing(560), 3.708, 0.001, 'doubling');
  near(E.F2X, 5.35 * Math.log(2), 1e-12);
  near(E.co2Forcing(1120), 2 * E.co2Forcing(560), 1e-9, 'quadrupling');
  near(E.co2Forcing(140), -E.co2Forcing(560), 1e-9, 'halving');
});

test('CO2 forcing rejects non-physical concentrations', () => {
  assert.throws(() => E.co2Forcing(0));
  assert.throws(() => E.co2Forcing(-5));
});

test('aerosol forcing is illustrative cooling: never positive, adds to CO2 forcing', () => {
  near(E.totalForcing({ co2: 560, aerosol: -1 }), E.co2Forcing(560) - 1, 1e-12);
  assert.throws(() => E.totalForcing({ co2: 420, aerosol: 0.5 }));
  assert.equal(E.totalForcing({ co2: 280, aerosol: 0 }), 0);
});

test('feedback parameter uses the lecture sign convention (λ < 0) and gives ECS ≈ 3 K', () => {
  assert.ok(E.LAMBDA < 0);
  near(E.equilibriumWarming(E.F2X), -E.F2X / E.LAMBDA, 1e-12);
  assert.ok(E.equilibriumWarming(E.F2X) > 2.5 && E.equilibriumWarming(E.F2X) < 3.5);
  assert.throws(() => E.equilibriumWarming(1, 0.5));
});

test('TOA imbalance ΔR = F + λΔT: zero at equilibrium, positive right after forcing', () => {
  const F = E.co2Forcing(560);
  near(E.imbalance(F, 0), F, 1e-12);
  near(E.imbalance(F, E.equilibriumWarming(F)), 0, 1e-12);
  near(E.imbalance(0, 0), 0, 0);
});

test('heat capacity and timescale have sensible units (100 m mixed layer → ~10 years)', () => {
  near(E.HEAT_CAPACITY, 1025 * 3990 * 100, 1);
  const tau = E.timescaleYears();
  assert.ok(tau > 8 && tau < 14, `tau=${tau}`);
});

test('transient warming lags equilibrium: 63 % after one τ, never overshoots', () => {
  const F = E.co2Forcing(560), Teq = E.equilibriumWarming(F), tau = E.timescaleYears();
  near(E.stepTemperature(0, F, tau), Teq * (1 - Math.exp(-1)), 1e-9);
  let T = 0;
  for (let y = 0; y < 100; y++) { T = E.stepTemperature(T, F, 1); assert.ok(T <= Teq + 1e-12); }
  near(T, Teq, Teq * 0.001, 'after 100 y');
});

test('time stepping is exact: many small steps equal one big step', () => {
  const F = 2;
  let T = 0; for (let i = 0; i < 1000; i++) T = E.stepTemperature(T, F, 0.05);
  near(T, E.stepTemperature(0, F, 50), 1e-9);
});

test('restoration: removing the forcing returns temperature to zero while energy is lost', () => {
  const run = E.simulate([{ years: 60, co2: 560, aerosol: 0 }, { years: 150, co2: 280, aerosol: 0 }], 0.5);
  const atSwitch = run.find((p) => p.t >= 60);
  assert.ok(atSwitch.T > 2.5);
  const after = run.filter((p) => p.t > 60.5);
  assert.ok(after.every((p) => p.R <= 1e-12), 'planet loses energy (ΔR ≤ 0) during recovery');
  near(run.at(-1).T, 0, 0.01, 'restored');
});

test('zero forcing keeps the climate at rest', () => {
  const run = E.simulate([{ years: 50, co2: 280, aerosol: 0 }], 1);
  assert.ok(run.every((p) => p.T === 0 && p.R === 0));
});

test('aerosol cooling offsets part of the CO2 warming', () => {
  const a = E.equilibriumWarming(E.totalForcing({ co2: 420, aerosol: 0 }));
  const b = E.equilibriumWarming(E.totalForcing({ co2: 420, aerosol: -1 }));
  assert.ok(b < a && b > 0);
});

test('outgoing longwave balances absorbed sunlight at equilibrium (OLR = ASR − ΔR)', () => {
  const asr = E.absorbedSolar(E.S0, E.ALBEDO);
  const F = E.co2Forcing(560);
  near(E.outgoingLongwave(F, 0), asr - F, 1e-12);
  near(E.outgoingLongwave(F, E.equilibriumWarming(F)), asr, 1e-9);
});
