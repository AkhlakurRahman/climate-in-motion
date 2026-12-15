// M7 · story engine (pure logic) and chapter content rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ease, pickActive, createTween, changedFrom, litLinks, sentenceCount, wordCount } from '../../src/story/engine.js';
import { CHAPTERS, chapterById } from '../../src/story/chapters.js';

test('ease: fixed ends, symmetric midpoint, clamped and monotonic', () => {
  assert.equal(ease(0), 0);
  assert.equal(ease(1), 1);
  assert.ok(Math.abs(ease(0.5) - 0.5) < 1e-12);
  assert.equal(ease(-1), 0);
  assert.equal(ease(2), 1);
  let prev = -1;
  for (let i = 0; i <= 100; i++) { const v = ease(i / 100); assert.ok(v >= prev); prev = v; }
});

test('pickActive: nearest beat centre to the focus line; none → −1', () => {
  assert.equal(pickActive([], 400), -1);
  assert.equal(pickActive([100, 420, 900], 400), 1);
  assert.equal(pickActive([-500, -100], 400), 1);
  assert.equal(pickActive([300, 500], 400), 0); // tie → earlier beat
});

test('tween: moves continuously from start to goal, never overshoots', () => {
  const tw = createTween([0, 0, 0]);
  tw.to([10, -4, 2], 1.0);
  const xs = [];
  for (let i = 0; i < 20; i++) xs.push(tw.step(0.05)[0]);
  assert.ok(xs.every((x, i) => i === 0 || x >= xs[i - 1]), 'monotonic');
  assert.ok(xs.every((x) => x <= 10 + 1e-12), 'no overshoot');
  assert.ok(xs[0] > 0 && xs[0] < 1, 'starts gently (eased)');
  tw.step(0.5);
  assert.deepEqual(tw.value(), [10, -4, 2]);
  assert.equal(tw.done(), true);
});

test('tween: zero duration (reduced motion) jumps immediately', () => {
  const tw = createTween([1, 1]);
  tw.to([5, 6], 0);
  assert.deepEqual(tw.value(), [5, 6]);
  assert.equal(tw.done(), true);
});

test('tween: retargeting mid-flight starts from the current value (no jump)', () => {
  const tw = createTween([0]);
  tw.to([10], 1);
  tw.step(0.5);
  const mid = tw.value()[0];
  tw.to([0], 1);
  const after = tw.step(0.01)[0];
  assert.ok(Math.abs(after - mid) < 0.05, `${mid} → ${after}`);
});

test('changedFrom: first changed node in a cause→effect chain', () => {
  assert.equal(changedFrom(['a', 'b', 'c'], ['a', 'b', 'c']), -1);
  assert.equal(changedFrom(['a', 'b', 'c'], ['a', 'x', 'y']), 1);
  assert.equal(changedFrom(null, ['a', 'b']), 0);
});

test('litLinks: links downstream of the changed node light up', () => {
  assert.deepEqual(litLinks(4, 0), [0, 1, 2]);
  assert.deepEqual(litLinks(4, 2), [2]);
  assert.deepEqual(litLinks(4, 3), []);
  assert.deepEqual(litLinks(4, -1), []);
});

test('sentenceCount and wordCount ignore decimals and units', () => {
  assert.equal(sentenceCount('The Sun gives 1360 W m⁻² at 1.5 AU.'), 1);
  assert.equal(sentenceCount('One. Two!'), 2);
  assert.equal(wordCount('Wind blows east, water goes south.'), 6);
});

// ---------------------------------------------------------------- content rules (design brief)
test('chapters: the three v0.1.0 scenes are ported, in order', () => {
  const ids = CHAPTERS.map((c) => c.id);
  assert.deepEqual(ids.slice(0, 3), ['earth', 'energy', 'ocean']);
  assert.equal(chapterById('energy').num, 2);
});

test('chapters: CIM-02 order Earth → Energy → Ocean wind → Density → … with sequential numbers', () => {
  const ids = CHAPTERS.map((c) => c.id);
  const want = ['earth', 'energy', 'ocean', 'density', 'stommel', 'seaice', 'icesheet'];
  assert.deepEqual(ids, want.slice(0, ids.length));
  assert.ok(ids.includes('density'), 'density chapter (M8) present');
  CHAPTERS.forEach((c, i) => assert.equal(c.num, i + 1, c.id));
});

test('chapters: 3–5 story beats, each one sentence of at most 22 words', () => {
  for (const ch of CHAPTERS) {
    assert.ok(ch.beats.length >= 3 && ch.beats.length <= 5, `${ch.id}: ${ch.beats.length} beats`);
    for (const b of ch.beats) {
      assert.equal(sentenceCount(b.text), 1, `${ch.id}/${b.id}: "${b.text}"`);
      assert.ok(wordCount(b.text) <= 22, `${ch.id}/${b.id}: ${wordCount(b.text)} words`);
    }
  }
});

test('chapters: every Equation drawer cites a lecture slide', () => {
  for (const ch of CHAPTERS) {
    const eqs = ch.beats.filter((b) => b.eq);
    assert.ok(eqs.length >= 1, `${ch.id} has an equation drawer`);
    for (const b of eqs) assert.match(b.eq.cite, /\b0\d [A-Z][\w -]+, slides? \d+/, `${ch.id}/${b.id}: ${b.eq.cite}`);
  }
});

test('chapters: Why? drawers stay short (≤ 3 sentences)', () => {
  for (const ch of CHAPTERS) for (const b of ch.beats) if (b.why) assert.ok(sentenceCount(b.why) <= 3, `${ch.id}/${b.id}`);
});

test('chapters: cause→effect chain has 3–6 short nodes and beats point at valid links', () => {
  for (const ch of CHAPTERS) {
    assert.ok(ch.chain.length >= 3 && ch.chain.length <= 6, ch.id);
    for (const n of ch.chain) assert.ok(wordCount(n) <= 3, `${ch.id}: ${n}`);
    for (const b of ch.beats) if (b.light !== undefined) assert.ok(b.light >= 0 && b.light < ch.chain.length, `${ch.id}/${b.id}`);
  }
});

test('chapters: each beat spotlights at most one control and ids are unique', () => {
  const seen = new Set();
  for (const ch of CHAPTERS) for (const b of ch.beats) {
    const key = `${ch.id}/${b.id}`;
    assert.ok(!seen.has(key)); seen.add(key);
    assert.ok(b.spot === undefined || typeof b.spot === 'string');
  }
});
