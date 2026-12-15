// M10 · sea-ice chapter content agrees with the physics module.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as I from '../../src/science/seaice.js';
import { LEARNING } from '../../src/learning/content.js';
import { chapterById } from '../../src/story/chapters.js';

test('sea-ice chapter: growth equation cites 05 Cryosphere slide 3, drift balance cites slide 7', () => {
  const ch = chapterById('seaice');
  assert.ok(ch, 'chapter exists');
  const cites = ch.beats.filter((b) => b.eq).map((b) => b.eq.cite).join(' | ');
  assert.match(cites, /05 Cryosphere, slide 3/);
  assert.match(cites, /05 Cryosphere, slides? (6|7)/);
  const ids = ch.beats.map((b) => b.id);
  for (const id of ['freeze', 'thick', 'drift']) assert.ok(ids.includes(id), id);
});

test('sea-ice prediction answer agrees with the model: 0.5 m ice grows 4× faster than 2 m ice in the same air', () => {
  const ratio = I.growthRate(0.5, -20) / I.growthRate(2, -20);
  assert.ok(Math.abs(ratio - 4) < 1e-12);
  const correct = LEARNING.seaice.predict.options.find((o) => o.correct);
  assert.match(correct.label, /thin/i);
  assert.match(correct.label, /4|four/i);
});
