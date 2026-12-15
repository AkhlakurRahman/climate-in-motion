// M8 · seawater density: linear equation of state, ambient column, neutral depth, parcel motion.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../src/science/density.js';

const d = (T, S, z) => D.density(T, S, z);

test('reference state gives ρ0', () => {
  assert.equal(d(D.T0, D.S0, 0), D.RHO0);
});

test('sign: ∂ρ/∂T < 0 (warmer water is lighter)', () => {
  for (const S of [32, 35, 38]) for (const z of [0, 1500]) assert.ok(d(5, S, z) > d(15, S, z));
  assert.ok(D.partials().dT < 0);
});

test('sign: ∂ρ/∂S > 0 (saltier water is denser)', () => {
  for (const T of [0, 10, 25]) assert.ok(d(T, 36, 0) > d(T, 34, 0));
  assert.ok(D.partials().dS > 0);
});

test('sign: ∂ρ/∂p > 0 (deeper water is compressed)', () => {
  assert.ok(d(10, 35, 2000) > d(10, 35, 0));
  assert.ok(D.partials().dp > 0);
  assert.ok(Math.abs(D.pressure(1000) - D.RHO0 * D.G * 1000) < 1e-6);
});

test('values stay inside the lecture range 1000–1050 kg m⁻³ over all slider ranges', () => {
  for (let T = D.RANGES.T[0]; T <= D.RANGES.T[1]; T += 1)
    for (let S = D.RANGES.S[0]; S <= D.RANGES.S[1]; S += 0.5)
      for (let z = 0; z <= D.ZMAX; z += 250) {
        const r = d(T, S, z);
        assert.ok(r >= 1000 && r <= 1050, `${T} ${S} ${z}: ${r}`);
      }
});

test('ambient column is stably stratified (potential density increases with depth)', () => {
  let prev = -Infinity;
  for (let z = 0; z <= D.ZMAX; z += 25) { const s = D.ambientSigma(z); assert.ok(s > prev, `${z}`); prev = s; }
});

test('pressure cancels: buoyancy depends on T and S only, not on the parcel depth term', () => {
  const z = 1200, a = D.ambient(z);
  const b1 = D.buoyancyDensity(a.T + 1, a.S, z);
  assert.ok(Math.abs(b1 - (D.sigma(a.T + 1, a.S) - D.ambientSigma(z))) < 1e-9);
});

test('neutral depth: parcel with the ambient T,S of depth z0 is neutral at z0', () => {
  for (const z0 of [150, 600, 1800]) {
    const a = D.ambient(z0);
    assert.ok(Math.abs(D.neutralDepth(a.T, a.S) - z0) < 0.5, `${z0}: ${D.neutralDepth(a.T, a.S)}`);
  }
});

test('neutral depth: lighter than the surface water floats; denser than the bottom water sinks to the floor', () => {
  assert.equal(D.neutralDepth(28, 34), 0);
  assert.equal(D.neutralDepth(-1.8, 37.5), D.ZMAX);
});

test('neutral depth: colder or saltier parcels settle deeper', () => {
  assert.ok(D.neutralDepth(6, 35) > D.neutralDepth(10, 35));
  assert.ok(D.neutralDepth(8, 35.2) > D.neutralDepth(8, 34.8));
});

test('parcel motion: moves continuously and monotonically to the neutral depth without overshoot', () => {
  const T = 4, S = 35, target = D.neutralDepth(T, S);
  let z = 0, prev = 0;
  for (let i = 0; i < 4000; i++) {
    z = D.stepParcel(z, T, S, 0.05);
    assert.ok(z >= prev - 1e-9 && z <= target + 1e-6, `step ${i}: ${z}`);
    assert.ok(z - prev < 0.06 * D.MAX_SPEED + 1e-9, 'no jumps');
    prev = z;
  }
  assert.ok(Math.abs(z - target) < 1, `${z} vs ${target}`);
});

test('parcel motion: a parcel below its neutral depth rises back', () => {
  const T = 12, S = 35, target = D.neutralDepth(T, S);
  let z = D.ZMAX;
  for (let i = 0; i < 4000; i++) z = D.stepParcel(z, T, S, 0.05);
  assert.ok(Math.abs(z - target) < 1 && target < D.ZMAX);
});
