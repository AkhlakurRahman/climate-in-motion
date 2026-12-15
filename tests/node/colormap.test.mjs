import { test } from 'node:test';
import assert from 'node:assert/strict';
import { anomalyColor, MISSING_RGB, LEGEND_STOPS, LIMIT } from '../../src/science/colormap.js';

test('zero anomaly is near-neutral (light)', () => {
  const [r, g, b] = anomalyColor(0);
  assert.ok(Math.min(r, g, b) > 220, `${r},${g},${b}`);
});

test('positive anomalies are red-dominant, negative blue-dominant', () => {
  const w = anomalyColor(2), c = anomalyColor(-2);
  assert.ok(w[0] > w[2] + 80);
  assert.ok(c[2] > c[0] + 80);
});

test('lightness is monotonic away from zero (readable without hue)', () => {
  const lum = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let prev = lum(anomalyColor(0));
  for (let t = 0.5; t <= LIMIT; t += 0.5) {
    const l = lum(anomalyColor(t)); assert.ok(l < prev, `warm t=${t}`); prev = l;
  }
  prev = lum(anomalyColor(0));
  for (let t = -0.5; t >= -LIMIT; t -= 0.5) {
    const l = lum(anomalyColor(t)); assert.ok(l < prev, `cold t=${t}`); prev = l;
  }
});

test('values beyond the limit are clamped', () => {
  assert.deepEqual(anomalyColor(LIMIT + 5), anomalyColor(LIMIT));
  assert.deepEqual(anomalyColor(-LIMIT - 5), anomalyColor(-LIMIT));
});

test('missing data uses a distinct grey', () => {
  assert.deepEqual(anomalyColor(NaN), MISSING_RGB);
  assert.deepEqual(anomalyColor(null), MISSING_RGB);
});

test('legend stops span -LIMIT..LIMIT symmetrically', () => {
  assert.equal(LEGEND_STOPS[0], -LIMIT);
  assert.equal(LEGEND_STOPS.at(-1), LIMIT);
  assert.ok(LEGEND_STOPS.includes(0));
});
