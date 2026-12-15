// Release metadata: one version string everywhere the user or the package can see it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
const main = readFileSync(new URL('../../src/main.js', import.meta.url), 'utf8');

test('release: package.json is v0.2.0 (CIM-02)', () => {
  assert.equal(pkg.version, '0.2.0');
});

test('release: app footer VERSION equals package.json version (no -dev suffix)', () => {
  const m = main.match(/export const VERSION = '([^']+)'/);
  assert.ok(m, 'VERSION constant present');
  assert.equal(m[1], pkg.version);
});

test('release: package description names all seven chapters\' topics', () => {
  for (const w of ['warming', 'energy', 'Ekman', 'density', 'Stommel', 'sea ice', 'sea level']) assert.match(pkg.description, new RegExp(w, 'i'));
});
