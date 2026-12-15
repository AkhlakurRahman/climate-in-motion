// M11 · ice-sheet & sea-level chapter content agrees with the physics module.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../../src/science/icesheet.js';
import { LEARNING } from '../../src/learning/content.js';
import { CHAPTERS, chapterById } from '../../src/story/chapters.js';

test('ice-sheet chapter follows sea ice; SLE cites 05 Cryosphere slide 13, thermosteric cites 04 slide 5', () => {
  const ch = chapterById('icesheet');
  assert.ok(ch, 'chapter exists');
  assert.equal(ch.num, 7);
  assert.equal(CHAPTERS.indexOf(ch), CHAPTERS.indexOf(chapterById('seaice')) + 1);
  const ids = ch.beats.map((b) => b.id);
  for (const id of ['balance', 'melt', 'float', 'expand', 'budget']) assert.ok(ids.includes(id), id);
  assert.ok(ch.beats.length >= 3 && ch.beats.length <= 5);
  const cites = ch.beats.filter((b) => b.eq).map((b) => b.eq.cite).join(' | ');
  assert.match(cites, /05 Cryosphere, slide 13/);
  assert.match(cites, /04 Ocean thermodynamics, slide 5/);
});

test('ice-sheet numbers in the text come from the model: 1000 Gt ≈ 2.8 mm and the thermosteric remainder', () => {
  const ch = chapterById('icesheet');
  const all = ch.beats.map((b) => `${b.text} ${b.why} ${b.eq ? b.eq.html : ''}`).join(' ');
  assert.match(all, new RegExp((1000 * S.mmPerGt()).toFixed(1).replace('.', '\\.') + ' mm'));
  assert.match(all, new RegExp(S.budget(S.LECTURE_BUDGET).thermosteric.toFixed(1).replace('.', '\\.')));
  assert.match(all, /illustrative/i, 'slider numbers are labelled illustrative');
});

test('ice-sheet prediction: grounded land ice raises the sea, floating ice barely (model ratio < 3 %)', () => {
  const m = 1000 * 1e12;
  assert.ok(S.floatingMeltRise(m) / S.sleFromMassLoss(m) < 0.03);
  const correct = LEARNING.icesheet.predict.options.filter((o) => o.correct);
  assert.equal(correct.length, 1);
  assert.match(correct[0].label, /land|grounded/i);
  assert.equal(LEARNING.icesheet.speak.length, 2);
  for (const s of LEARNING.icesheet.speak) for (const k of s.keyTerms) assert.ok(s.answer.toLowerCase().includes(k.toLowerCase()), k);
});
