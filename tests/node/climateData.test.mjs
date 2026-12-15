import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { decodeFrame, nearestYear, describeYear, valueAt, MISSING } from '../../src/science/climateData.js';

const DATA_PATH = new URL('../../src/generated/climate_data.json', import.meta.url);

function encode(values) {
  const buf = Buffer.alloc(values.length * 2);
  values.forEach((v, i) => buf.writeInt16LE(Number.isNaN(v) ? MISSING : Math.round(v * 100), i * 2));
  return buf.toString('base64');
}

test('decodeFrame restores centi-kelvin values and NaN for missing', () => {
  const f = decodeFrame(encode([0, 1.23, -2.5, NaN]));
  assert.equal(f.length, 4);
  assert.ok(Math.abs(f[1] - 1.23) < 1e-6);
  assert.ok(Math.abs(f[2] + 2.5) < 1e-6);
  assert.ok(Number.isNaN(f[3]));
});

test('nearestYear snaps to available frame years', () => {
  const years = [1880, 1900, 2020, 2025];
  assert.equal(nearestYear(years, 1889), 1880);
  assert.equal(nearestYear(years, 2023), 2025);
  assert.equal(nearestYear(years, 3000), 2025);
});

test('describeYear produces a plain-language summary with signed numbers and units', () => {
  const s = describeYear(2025, { global: 1.197, arctic: 3.1, tropics: 0.9, nh: 1.4, sh: 0.9, antarctic: 0.3, coverage_area_pct: 99.1, published_jd: 1.19 });
  assert.match(s, /2025/);
  assert.match(s, /\+1\.20 K/);
  assert.match(s, /Arctic/);
  assert.match(s, /1951.1980/);
  assert.match(s, /warmer/);
  const c = describeYear(1910, { global: -0.436, arctic: -0.5, tropics: -0.4, nh: -0.4, sh: -0.4, antarctic: 0, coverage_area_pct: 92, published_jd: -0.43 });
  assert.match(c, /−0\.44 K|-0\.44 K/);
  assert.match(c, /cooler/);
});

test('real payload: frames decode to 90x180, change between years and Leipzig is readable', { skip: !existsSync(DATA_PATH) }, () => {
  const data = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
  assert.equal(data.meta.baseline, '1951-1980 mean');
  const a = decodeFrame(data.frames['1880']), b = decodeFrame(data.frames['2025']);
  assert.equal(a.length, 90 * 180); assert.equal(b.length, 90 * 180);
  let differ = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) differ++;
  assert.ok(differ > 10000);
  const nanA = a.filter(Number.isNaN).length, nanB = b.filter(Number.isNaN).length;
  assert.equal(nanA, data.stats['1880'].missing_cells);
  assert.equal(nanB, data.stats['2025'].missing_cells);
  const leipzig = valueAt(b, 12.37, 51.34);
  assert.ok(Number.isFinite(leipzig));
  // area-weighted mean recomputed in JS matches the Python stats
  let num = 0, den = 0;
  for (let r = 0; r < 90; r++) {
    const w = Math.cos((89 - 2 * r) * Math.PI / 180);
    for (let c = 0; c < 180; c++) { const v = b[r * 180 + c]; if (!Number.isNaN(v)) { num += w * v; den += w; } }
  }
  assert.ok(Math.abs(num / den - data.stats['2025'].global) < 0.002);
});
