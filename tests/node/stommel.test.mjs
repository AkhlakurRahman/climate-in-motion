// M9 · Stommel two-box model (lecture 03 Ocean, slide 7): box 1 = high latitudes, box 2 = low latitudes.
// q = k(ρ1 − ρ2)/ρ0 = k[α(T2 − T1) − β(S2 − S1)];  q > 0: sinking at high latitudes (thermal mode).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/science/stommel.js';

const P = M.defaults();

test('sign convention: thermal-only (equal salinity, poles colder) gives q > 0, sinking at high latitudes', () => {
  const q = M.flow({ T1: 5, T2: 25, S1: 35, S2: 35 }, P);
  assert.ok(q > 0);
  assert.ok(Math.abs(q - P.k * P.alpha * 20) < 1e-12);
});

test('sign convention: saline-only (equal temperature, tropics saltier) reverses the flow, q < 0', () => {
  assert.ok(M.flow({ T1: 15, T2: 15, S1: 35, S2: 36 }, P) < 0);
});

test('q follows the density difference ρ1 − ρ2 of the lecture equation of state', () => {
  const s = { T1: 4, T2: 22, S1: 34.5, S2: 35.8 };
  const rho = (T, S) => 1 - P.alpha * T + P.beta * S;
  assert.ok(Math.abs(M.flow(s, P) - P.k * (rho(s.T1, s.S1) - rho(s.T2, s.S2))) < 1e-12);
});

test('salt is conserved: S1 + S2 stays constant for any freshwater forcing', () => {
  for (const H of [-0.01, 0, 0.015, 0.04]) {
    let s = M.presentDay(P);
    const total = s.S1 + s.S2;
    for (let i = 0; i < 2000; i++) s = M.step(s, { ...P, H }, 0.5);
    assert.ok(Math.abs(s.S1 + s.S2 - total) < 1e-9, `${H}: ${s.S1 + s.S2 - total}`);
  }
});

test('analytic steady states: E = x|1 − x| with x = βΔS/(αΔT); stability as in Stommel (1961)', () => {
  const st = M.steadyStates(0.1);
  const xs = st.map((r) => r.x).sort((a, b) => a - b);
  assert.equal(st.length, 3);
  assert.ok(Math.abs(xs[0] - (1 - Math.sqrt(0.6)) / 2) < 1e-12);
  assert.ok(Math.abs(xs[1] - (1 + Math.sqrt(0.6)) / 2) < 1e-12);
  assert.ok(Math.abs(xs[2] - (1 + Math.sqrt(1.4)) / 2) < 1e-12);
  assert.deepEqual(st.sort((a, b) => a.x - b.x).map((r) => r.stable), [true, false, true]);
  assert.equal(M.steadyStates(0.3).length, 1);
  assert.equal(M.steadyStates(-0.05).length, 1);
  assert.equal(M.E_CRIT, 0.25);
});

test('time integration converges to the analytic thermal and saline states (bistability at the same forcing)', () => {
  const E = 0.1, H = M.H_of(E, P);
  let a = M.presentDay(P), b = M.fromX(2.0, P);
  for (let i = 0; i < 6000; i++) { a = M.step(a, { ...P, H }, 0.5); b = M.step(b, { ...P, H }, 0.5); }
  const [xa, xb] = [M.xOf(a, P), M.xOf(b, P)];
  assert.ok(Math.abs(xa - (1 - Math.sqrt(1 - 4 * E)) / 2) < 1e-6, `thermal ${xa}`);
  assert.ok(Math.abs(xb - (1 + Math.sqrt(1 + 4 * E)) / 2) < 1e-6, `saline ${xb}`);
  assert.ok(M.flow(a, P) > 0 && M.flow(b, P) < 0, 'two stable states with opposite circulation');
});

test('beyond the bifurcation (E > 1/4) the thermal circulation collapses and reverses', () => {
  let s = M.presentDay(P);
  const H = M.H_of(0.3, P);
  for (let i = 0; i < 6000; i++) s = M.step(s, { ...P, H }, 0.5);
  assert.ok(M.flow(s, P) < 0);
});

test('hysteresis: slow sweep up collapses near E = 1/4, sweep down recovers only near E = 0', () => {
  const loop = M.hysteresis(P, { Emin: -0.06, Emax: 0.34, n: 41, years: 1500 });
  const up = loop.up, down = loop.down;
  const collapse = up.find((p) => p.q < 0).E;
  const recover = down.find((p) => p.q > 0).E;
  assert.ok(collapse > 0.24 && collapse < 0.28, `collapse at ${collapse}`);
  assert.ok(recover < 0.01 && recover > -0.03, `recover at ${recover}`);
  const mid = (arr) => arr.find((p) => Math.abs(p.E - 0.1) < 1e-9).q;
  assert.ok(mid(up) > 0 && mid(down) < 0, 'two different states at the same forcing');
});

test('temperature relaxes toward the atmospheric T* when restoring is finite', () => {
  const p = { ...P, tauT: 5 };
  let s = { T1: 15, T2: 15, S1: 35, S2: 35 };
  for (let i = 0; i < 4000; i++) s = M.step(s, p, 0.25);
  assert.ok(s.T2 - s.T1 > 0 && s.T1 < 15 && s.T2 > 15);
});
