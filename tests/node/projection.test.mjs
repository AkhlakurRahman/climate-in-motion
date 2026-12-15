import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { lonLatToVector, lonLatToUV, cellIndex, cellCenter, vectorToLonLat } from '../../src/science/projection.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} != ${b}`);

test('lonLatToUV maps 180W/90N to top-left and 180E/90S to bottom-right (uv.y = 1 at north)', () => {
  assert.deepEqual(lonLatToUV(-180, 90), [0, 1]);
  assert.deepEqual(lonLatToUV(180, -90), [1, 0]);
  assert.deepEqual(lonLatToUV(0, 0), [0.5, 0.5]);
});

test('lonLatToVector agrees with THREE.SphereGeometry vertices at the same UV', () => {
  const geo = new THREE.SphereGeometry(1, 36, 18);
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  let checked = 0;
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (v <= 0.001 || v >= 0.999) continue; // poles: longitude undefined
    const lon = u * 360 - 180, lat = v * 180 - 90;
    const p = lonLatToVector(lon, lat, 1);
    close(p.x, pos.getX(i), 1e-6); close(p.y, pos.getY(i), 1e-6); close(p.z, pos.getZ(i), 1e-6);
    checked++;
  }
  assert.ok(checked > 500);
});

test('cardinal directions: north pole is +y, Greenwich/equator is +x, 90E is -z', () => {
  const n = lonLatToVector(0, 90, 1); close(n.y, 1);
  const g = lonLatToVector(0, 0, 1); close(g.x, 1); close(g.z, 0);
  const e = lonLatToVector(90, 0, 1); close(e.z, -1); close(e.x, 0);
});

test('vectorToLonLat inverts lonLatToVector (Leipzig)', () => {
  const [lon, lat] = vectorToLonLat(lonLatToVector(12.37, 51.34, 2.5));
  close(lon, 12.37, 1e-9); close(lat, 51.34, 1e-9);
});

test('cellIndex uses data layout row 0 = 89N, col 0 = 179W on a 2-degree grid', () => {
  assert.deepEqual(cellIndex(-179.5, 89.9), { row: 0, col: 0 });
  assert.deepEqual(cellIndex(179.9, -89.9), { row: 89, col: 179 });
  // Leipzig 12.37E 51.34N -> cell centred at 13E 51N
  const c = cellIndex(12.37, 51.34);
  assert.deepEqual(cellCenter(c.row, c.col), { lon: 13, lat: 51 });
  // wrap-around longitudes
  assert.deepEqual(cellIndex(181, 0), cellIndex(-179, 0));
});
