// Story engine: pure helpers for the scroll story (no DOM, no Three.js) so they can be unit-tested.

/** Ease-in-out cubic on [0, 1], clamped. */
export function ease(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/** Index of the beat whose centre is closest to the focus line (ties → earlier beat); −1 if none. */
export function pickActive(centers, focus) {
  let best = -1, dist = Infinity;
  centers.forEach((c, i) => { const d = Math.abs(c - focus); if (d < dist) { dist = d; best = i; } });
  return best;
}

/**
 * Eased vector tween. to(goal, seconds) retargets from the current value, so motion never jumps;
 * seconds = 0 (reduced motion) snaps immediately.
 */
export function createTween(initial) {
  let from = initial.slice(), goal = initial.slice(), cur = initial.slice(), dur = 0, t = 0;
  return {
    to(next, seconds) {
      from = cur.slice(); goal = next.slice(); dur = Math.max(0, seconds); t = 0;
      if (dur === 0) cur = goal.slice();
      return this;
    },
    step(dt) {
      if (dur === 0 || t >= dur) { cur = goal.slice(); return cur; }
      t = Math.min(dur, t + dt);
      const k = ease(t / dur);
      cur = from.map((a, i) => a + (goal[i] - a) * k);
      if (t >= dur) cur = goal.slice();
      return cur;
    },
    value: () => cur.slice(),
    done: () => dur === 0 || t >= dur,
  };
}

/** First node whose displayed value changed (−1 if nothing changed). */
export function changedFrom(prev, next) {
  if (!prev) return next.length ? 0 : -1;
  for (let i = 0; i < next.length; i++) if (prev[i] !== next[i]) return i;
  return -1;
}

/** Link i joins node i → i+1; everything downstream of the changed node lights up. */
export function litLinks(nodeCount, from) {
  if (from < 0) return [];
  const out = [];
  for (let i = from; i < nodeCount - 1; i++) out.push(i);
  return out;
}

/** Sentence count that ignores decimal points ("1.5") and abbreviations inside numbers. */
export function sentenceCount(text) {
  const t = String(text).replace(/(\d)\.(\d)/g, '$1,$2').replace(/\b(e\.g|i\.e|cf|vs|approx)\./gi, '$1').trim();
  if (!t) return 0;
  return (t.match(/[.!?…]+(?=\s|$)/g) || []).length || 1;
}

export function wordCount(text) {
  return String(text).trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}
