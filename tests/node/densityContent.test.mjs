// M8 · density lab: chapter content agrees with the physics module.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../../src/science/density.js';
import { LEARNING } from '../../src/learning/content.js';
import { chapterById } from '../../src/story/chapters.js';

test('density chapter: equation drawer cites the lecture equation-of-state slide', () => {
  const ch = chapterById('density');
  assert.ok(ch, 'chapter exists');
  const eos = ch.beats.find((b) => b.eq && /ρ0|ρ₀/.test(b.eq.html));
  assert.ok(eos, 'EOS shown');
  assert.match(eos.eq.cite, /03 Ocean, slides? 1\b/);
});

test('density prediction answer agrees with the model (cooled surface parcel sinks to an interior neutral depth)', () => {
  const surf = D.ambient(0);
  const z = D.neutralDepth(4, surf.S);
  assert.ok(z > 0 && z < D.ZMAX, `neutral depth ${z}`);
  const correct = LEARNING.density.predict.options.find((o) => o.correct);
  assert.match(correct.label, /sinks until/i);
});
