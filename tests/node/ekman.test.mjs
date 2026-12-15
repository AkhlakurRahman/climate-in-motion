import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as K from '../../src/science/ekman.js';

const near = (a, b, eps, msg = '') => assert.ok(Math.abs(a - b) <= eps, `${msg} ${a} vs ${b} (±${eps})`);
const ang = (v) => Math.atan2(v.y, v.x) * 180 / Math.PI; // degrees, x = east, y = north
const rel = (v, w) => { let d = ang(v) - ang(w); while (d > 180) d -= 360; while (d <= -180) d += 360; return d; };
const EAST = { x: 0.1, y: 0 };

test('Coriolis parameter: f = 2Ω sin φ, positive north, negative south, zero at equator', () => {
  near(K.coriolis(45), 2 * 7.2921e-5 * Math.sin(Math.PI / 4), 1e-12);
  assert.ok(K.coriolis(-30) < 0);
  near(K.coriolis(0), 0, 1e-20);
});

test('wind stress: bulk formula, zero for calm, quadratic in speed, along the wind', () => {
  const t0 = K.windStress(0, 90);
  assert.equal(Math.hypot(t0.x, t0.y), 0);
  const t10 = K.windStress(10, 90), t20 = K.windStress(20, 90);
  near(Math.hypot(t20.x, t20.y) / Math.hypot(t10.x, t10.y), 4, 1e-9);
  near(Math.hypot(t10.x, t10.y), 1.22 * 1.3e-3 * 100, 1e-9);
  near(t10.x, Math.hypot(t10.x, t10.y), 1e-12, 'toward east'); // 90° compass = toward east
  near(K.windStress(10, 0).y, Math.hypot(t10.x, t10.y), 1e-12, 'toward north');
});

test('net Ekman transport magnitude is τ/(ρ f) per metre width (units m² s⁻¹)', () => {
  const M = K.transport(EAST, 45);
  near(Math.hypot(M.x, M.y), 0.1 / (1025 * K.coriolis(45)), 1e-12);
  near(Math.hypot(M.x, M.y), 0.946, 0.002);
});

test('Northern Hemisphere: transport 90° to the right of the wind', () => {
  near(rel(K.transport(EAST, 45), EAST), -90, 1e-9);
  const north = { x: 0, y: 0.2 };
  near(rel(K.transport(north, 30), north), -90, 1e-9);
});

test('hemisphere reversal: Southern Hemisphere transport is 90° to the left, same magnitude', () => {
  const n = K.transport(EAST, 45), s = K.transport(EAST, -45);
  near(rel(s, EAST), 90, 1e-9);
  near(Math.hypot(n.x, n.y), Math.hypot(s.x, s.y), 1e-12);
  near(n.x + s.x, 0, 1e-12); near(n.y + s.y, 0, 1e-12);
});

test('zero stress gives zero transport and zero currents at every depth', () => {
  const M = K.transport({ x: 0, y: 0 }, 45);
  assert.equal(Math.hypot(M.x, M.y), 0);
  for (const z of [0, 10, 50, 200]) { const v = K.velocity({ x: 0, y: 0 }, 45, z); assert.equal(Math.hypot(v.x, v.y), 0); }
});

test('equator excluded: theory invalid where |φ| < 5°', () => {
  assert.equal(K.isValidLatitude(0), false);
  assert.equal(K.isValidLatitude(4.9), false);
  assert.equal(K.isValidLatitude(-5), true);
  assert.throws(() => K.transport(EAST, 0), RangeError);
  assert.throws(() => K.velocity(EAST, 2, 0), RangeError);
});

test('idealised surface current is 45° right of the wind (NH) and 45° left (SH)', () => {
  near(rel(K.velocity(EAST, 45, 0), EAST), -45, 1e-9);
  near(rel(K.velocity(EAST, -45, 0), EAST), 45, 1e-9);
});

test('depth decay: speed falls as exp(−z/D) and turns by z/D radians', () => {
  const D = K.decayDepth(45);
  const s0 = Math.hypot(...Object.values(K.velocity(EAST, 45, 0)));
  const s1 = Math.hypot(...Object.values(K.velocity(EAST, 45, D)));
  near(s1 / s0, Math.exp(-1), 1e-12);
  near(rel(K.velocity(EAST, 45, D), K.velocity(EAST, 45, 0)), -180 / Math.PI, 1e-9);
  // at the Ekman depth πD the current flows opposite to the surface current, 4 % of its speed
  const sE = Math.hypot(...Object.values(K.velocity(EAST, 45, Math.PI * D)));
  near(Math.abs(rel(K.velocity(EAST, 45, Math.PI * D), K.velocity(EAST, 45, 0))), 180, 1e-6);
  near(sE / s0, Math.exp(-Math.PI), 1e-12);
});

test('decay depth D = sqrt(2 A_z / |f|) with the stated eddy viscosity (≈ 31 m at 45°)', () => {
  near(K.decayDepth(45), Math.sqrt(2 * K.AZ / K.coriolis(45)), 1e-12);
  assert.ok(K.decayDepth(45) > 25 && K.decayDepth(45) < 40);
  assert.ok(K.decayDepth(10) > K.decayDepth(60), 'deeper layer at low latitude');
});

test('integrating the spiral over depth reproduces the bulk transport (consistency)', () => {
  for (const lat of [20, 45, -60]) {
    const M = K.transport({ x: 0.07, y: -0.05 }, lat);
    const N = K.integrateSpiral({ x: 0.07, y: -0.05 }, lat);
    near(N.x, M.x, Math.hypot(M.x, M.y) * 0.002, `x lat ${lat}`);
    near(N.y, M.y, Math.hypot(M.x, M.y) * 0.002, `y lat ${lat}`);
  }
});

test('bulk transport does not depend on the assumed eddy viscosity', () => {
  const a = K.integrateSpiral(EAST, 45, { az: 0.01 }), b = K.integrateSpiral(EAST, 45, { az: 0.1 });
  near(a.x, b.x, 0.003); near(a.y, b.y, 0.003);
});

test('profile helper returns levels with depth, speed and angle relative to the wind', () => {
  const p = K.profile(EAST, 45, [0, 10, 20]);
  assert.equal(p.length, 3);
  near(p[0].relAngle, -45, 1e-9);
  assert.ok(p[1].speed < p[0].speed && p[2].relAngle < p[1].relAngle);
});
