// M9 · Stommel chapter content agrees with the model.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../../src/science/stommel.js';
import { LEARNING } from '../../src/learning/content.js';
import { chapterById } from '../../src/story/chapters.js';

test('stommel chapter: q equation cites lecture 03 Ocean slide 7 and states the box convention', () => {
  const ch = chapterById('stommel');
  assert.ok(ch, 'chapter exists');
  const eq = ch.beats.find((b) => b.eq && /q = k/.test(b.eq.html));
  assert.match(eq.eq.cite, /03 Ocean, slide 7/);
  assert.match(eq.eq.html, /box 1 = high latitudes/);
});

test('stommel chapter compares thermal-only and saline-only circulation', () => {
  const ids = chapterById('stommel').beats.map((b) => b.id);
  assert.ok(ids.includes('thermal') && ids.includes('saline'));
});

test('stommel prediction answer agrees with the model: collapse, then no recovery when the water is removed', () => {
  const P = M.defaults();
  const loop = M.hysteresis(P, { Emin: 0, Emax: 0.3, n: 31, years: 1500 });
  assert.ok(loop.up.at(-1).q < 0, 'collapsed at the end of the up-sweep');
  assert.ok(loop.down.find((p) => Math.abs(p.E - 0.1) < 1e-9).q < 0, 'still collapsed after removing most of the water');
  const correct = LEARNING.stommel.predict.options.find((o) => o.correct);
  assert.match(correct.label, /stays collapsed/i);
});
