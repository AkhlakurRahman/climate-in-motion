import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEARNING, M6_TARGETS, gradePrediction } from '../../src/learning/content.js';
import { CHAPTERS } from '../../src/story/chapters.js';

const IDS = CHAPTERS.map((c) => c.id);

test('every chapter has one prediction with exactly one correct option and feedback for each option', () => {
  for (const id of IDS) {
    const p = LEARNING[id].predict;
    assert.ok(p.question.length > 20, id);
    assert.ok(p.options.length >= 3, id);
    assert.equal(p.options.filter((o) => o.correct).length, 1, id);
    for (const o of p.options) assert.ok(o.feedback && o.feedback.length > 15, `${id} ${o.label}`);
  }
});

test('gradePrediction returns correctness and the option feedback', () => {
  const p = LEARNING.ocean.predict;
  const right = p.options.findIndex((o) => o.correct);
  const wrong = p.options.findIndex((o) => !o.correct);
  assert.deepEqual(gradePrediction('ocean', right), { correct: true, feedback: p.options[right].feedback });
  assert.equal(gradePrediction('ocean', wrong).correct, false);
  assert.throws(() => gradePrediction('ocean', 99));
});

test('each chapter has a 30-second and a 90-second oral prompt with model answer and key terms', () => {
  for (const id of IDS) {
    const secs = LEARNING[id].speak.map((s) => s.seconds).sort((a, b) => a - b);
    assert.deepEqual(secs, [30, 90], id);
    for (const s of LEARNING[id].speak) {
      assert.ok(s.prompt.endsWith('?'), s.prompt);
      assert.ok(s.answer.length > 80, `${id} answer too short`);
      assert.ok(s.keyTerms.length >= 3);
      for (const k of s.keyTerms) assert.ok(s.answer.toLowerCase().includes(k.toLowerCase()), `${id}: key term "${k}" not in model answer`);
    }
  }
});

test('the five M6 teach-back targets are each covered by a prompt', () => {
  assert.equal(M6_TARGETS.length, 5);
  const covered = new Set(Object.values(LEARNING).flatMap((l) => l.speak.map((s) => s.target)));
  for (const t of M6_TARGETS) assert.ok(covered.has(t.id), `uncovered ${t.id}`);
});

test('the ocean prediction answer agrees with the physics module (90° right at 45°N)', async () => {
  const K = await import('../../src/science/ekman.js');
  const M = K.transport(K.windStress(10, 90), 45);
  const correct = LEARNING.ocean.predict.options.find((o) => o.correct);
  assert.ok(M.y < 0 && Math.abs(M.x) < 1e-12);
  assert.match(correct.label, /south/i);
});
