// CIM-03: every equation explains its terms; every chain arrow says what it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, DRIFT_PCT } from '../../src/story/chapters.js';
import { TERMS, LINKS, termsFor } from '../../src/story/terms.js';
import * as I from '../../src/science/seaice.js';

const eqBeats = CHAPTERS.flatMap((c) => c.beats.filter((b) => b.eq).map((b) => [c.id, b.id]));

test('every Equation drawer has a term list (symbol + plain meaning)', () => {
  assert.ok(eqBeats.length >= 30, `only ${eqBeats.length} equations`);
  for (const [c, b] of eqBeats) {
    const t = termsFor(c, b);
    assert.ok(Array.isArray(t) && t.length >= 2, `${c}/${b} has no term list`);
    for (const x of t) {
      assert.equal(typeof x.s, 'string', `${c}/${b} symbol`);
      assert.ok(x.s.length > 0 && x.name.length >= 5, `${c}/${b}: '${x.s}' needs a meaning`);
      if (x.v) assert.equal(typeof x.v, 'function');
    }
  }
});

test('no orphan term lists (every key belongs to an equation beat)', () => {
  const keys = new Set(eqBeats.map(([c, b]) => `${c}/${b}`));
  for (const k of Object.keys(TERMS)) assert.ok(keys.has(k), `orphan ${k}`);
});

test('most equations show at least one live value from the model', () => {
  const live = eqBeats.filter(([c, b]) => termsFor(c, b).some((x) => x.v)).length;
  assert.ok(live / eqBeats.length >= 0.9, `${live}/${eqBeats.length}`);
});

test('every chain arrow has a verb phrase (links = nodes − 1)', () => {
  for (const c of CHAPTERS) {
    assert.ok(Array.isArray(LINKS[c.id]), `${c.id} has no link verbs`);
    assert.equal(LINKS[c.id].length, c.chain.length - 1, c.id);
    for (const v of LINKS[c.id]) assert.ok(v.length >= 3 && v.length <= 32, `${c.id}: '${v}'`);
  }
});

test('live term values evaluate on representative model states', () => {
  const states = {
    earth: [{ leipzig: 2.2 }, ['2025', '+1.20 K', '+2.91 K', '×2.4']],
    energy: [{ co2: 560, aerosol: -1, F: 2.7, T: 1.2, Teq: 2.2, R: 1.2, spread: 1 }, []],
    ocean: [{ lat: 45, speed: 10, valid: true, tau: 0.159, Mmag: 1.5, D: 31, levels: [{ z: 0, speed: 0.068 }, { z: 10, speed: 0.05 }] }, []],
    density: [{ T: 4, S: 35.2, z: 500, rho: 1030, rhoWater: 1029, drho: 1, neutral: 2000 }, []],
    stommel: [{ T1: 5, T2: 25, S1: 34.3, S2: 35.7, qSv: 12, HSv: 0.44, E: 0.2, x: 0.27 }, ['', '', '+2.3 kg m⁻³', '', '17 Sv·g/kg']],
    seaice: [{ h: 0.9, Ta: -20, fc: 40, cmDay: 1.1, fdd: 800, wind: [0, 10], speed: 0.16, angle: -27, lat: 80 }, []],
    icesheet: [{ acc: 600, melt: 550, calving: 300, balance: -250, slIce: 1.3, massGt: -500, shelfMeltedGt: 100, slShelf: 0.01, slThermo: 2, heatJ: 1e22 }, []],
  };
  for (const [key, terms] of Object.entries(TERMS)) {
    const [d, c] = states[key.split('/')[0]];
    for (const t of terms) if (t.v) {
      const out = t.v(d, c);
      assert.ok(out === undefined || (typeof out === 'string' && out.length > 0 && !/NaN|undefined/.test(out)), `${key} ${t.s}: ${out}`);
    }
  }
});

test('sea-ice prose states the model wind factor instead of a bare "2 %"', () => {
  const u = I.freeDrift({ ua: [0, 10], uo: [0, 0], h: 1, lat: 80 }).u;
  const pct = (100 * Math.hypot(...u)) / 10;
  assert.ok(pct > 1 && pct < 3, String(pct));
  assert.equal(DRIFT_PCT, pct.toFixed(1));
  const why = CHAPTERS.find((c) => c.id === 'seaice').beats.find((b) => b.id === 'drift').why;
  assert.ok(why.includes(`${DRIFT_PCT} %`), why);
});

test('sea-level budget calls the remainder "mostly" thermal expansion (not all of it)', () => {
  const why = CHAPTERS.find((c) => c.id === 'icesheet').beats.find((b) => b.id === 'budget').why;
  assert.match(why, /mostly thermal expansion/);
});
