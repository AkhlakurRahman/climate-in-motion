// M7 · story shell: scroll chapters, pinned stage, camera moves, spotlight, cause→effect chain,
// Why?/Equation drawers, in-world live labels, live plot dot, reduced motion, no-WebGL, mobile.
import { sentenceCount } from '../../../src/story/engine.js';

export async function gateM7({ open, check, dbg, shot }) {
  const G = 'M7';
  const { ctx, page, external, errors } = await open();
  const ui = await page.evaluate(() => ({
    h1: [...document.querySelectorAll('h1')].map((h) => h.textContent),
    chapters: [...document.querySelectorAll('.chapter')].map((c) => c.dataset.scene),
    stagePos: getComputedStyle(document.getElementById('stage')).position,
  }));
  check(G, 'one page h1 (title) and chapters in story order', ui.h1.length === 1 && /Climate in Motion/.test(ui.h1[0]) && ui.chapters.slice(0, 3).join() === 'earth,energy,ocean', JSON.stringify(ui));
  check(G, 'stage is pinned (fixed) while the story scrolls', ui.stagePos === 'fixed', ui.stagePos);
  await shot(page, 'm7-landing.png');

  // real wheel scrolling over the 3D stage must scroll the story (zoom disabled), and change chapters
  await page.mouse.move(1000, 450);
  let sceneSeen = new Set(), beatSeq = [];
  for (let i = 0; i < 70; i++) {
    await page.mouse.wheel(0, 380);
    await page.waitForTimeout(60);
    const b = await page.evaluate(() => window.__CIM.beat());
    sceneSeen.add(b.scene);
    if (beatSeq.at(-1) !== `${b.scene}/${b.beat}`) beatSeq.push(`${b.scene}/${b.beat}`);
    if (b.scene === 'ocean') break;
  }
  check(G, 'mouse wheel over the 3D stage scrolls the story into later chapters', sceneSeen.has('energy') && sceneSeen.has('ocean'), [...sceneSeen].join(','));
  const earthOrder = beatSeq.filter((x) => x.startsWith('earth/')).map((x) => x.split('/')[1]);
  check(G, 'earth beats visited in order while scrolling', earthOrder.join(',') === '_open,anomaly,_predict,time,arctic,gaps,_free', earthOrder.join(','));

  // each beat: one sentence; spotlight at most one control; chain focus = beat's link
  const say = await page.evaluate(() => [...document.querySelectorAll('.beat:not(.predict):not(.opener) .say')].map((p) => p.textContent));
  check(G, 'every story beat shows one sentence', say.length >= 12 && say.every((t) => t.split(/(?<=[.!?])\s/).length === 1), say.length);
  check(G, 'one-sentence rule holds with the unit-tested counter', say.every((t) => sentenceCount(t) === 1));

  // camera move: continuous glide to the beat's preset
  const settle = () => page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  await page.evaluate(() => window.__CIM.goBeat('earth', 'anomaly'));
  await settle();
  const c0 = await page.evaluate(() => window.__CIM.cam());
  await page.evaluate(() => window.__CIM.goBeat('earth', 'arctic'));
  const flying = await page.evaluate(() => window.__CIM.flying());
  await page.waitForTimeout(800);
  const cMid = await page.evaluate(() => window.__CIM.cam());
  await settle();
  const c1 = await page.evaluate(() => window.__CIM.cam());
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  check(G, 'camera glides (eased, in-between frame) to the new beat', flying && dist(c0, cMid) > 0.05 && dist(cMid, c1) > 0.05 && !(await page.evaluate(() => window.__CIM.flying())), `${dist(c0, cMid).toFixed(2)} / ${dist(cMid, c1).toFixed(2)}`);
  check(G, 'arctic beat looks from high northern latitude', c1[1] / Math.hypot(...c1) > 0.8, c1.map((x) => x.toFixed(2)).join(','));
  let ch = await page.evaluate(() => window.__CIM.chain());
  check(G, 'arctic beat focuses the "Arctic ΔT" chain node', ch.focus === 2 && (await page.locator('#chain .node.focus .k').textContent()) === 'Arctic ΔT', JSON.stringify(ch));
  const d = await dbg(page, 'earth');
  const leip = await page.locator('.label3d', { hasText: 'Leipzig' }).textContent();
  check(G, 'in-world label: Leipzig shows the live data value', leip.includes((d.leipzig >= 0 ? '+' : '−') + Math.abs(d.leipzig).toFixed(2)), leip);
  await shot(page, 'm7-earth-arctic.png');

  // spotlight + chain lighting on a control change
  await page.evaluate(() => window.__CIM.goBeat('earth', 'anomaly'));
  await page.waitForTimeout(300);
  const spots = await page.evaluate(() => [...document.querySelectorAll('#controlbar .spot')].map((e) => e.querySelector('input,button')?.id || e.id));
  check(G, 'beat spotlights exactly its control (year slider)', spots.length === 1 && spots[0] === 'e-slider', spots.join(','));
  const dot0 = await page.evaluate(() => { const c = document.querySelector('#plot .marker circle'); return [c.getAttribute('cx'), c.getAttribute('cy')]; });
  await page.locator('#e-slider').fill('5');
  const litOk = await page.waitForFunction(() => window.__CIM.chain().lit.length >= 2, null, { timeout: 3000 }).then(() => true, () => false);
  ch = await page.evaluate(() => window.__CIM.chain());
  check(G, 'chain: changing the year lights the downstream links', litOk && ch.values[0] === String((await dbg(page, 'earth')).year), JSON.stringify(ch));
  const dot1 = await page.evaluate(() => { const c = document.querySelector('#plot .marker circle'); return [c.getAttribute('cx'), c.getAttribute('cy')]; });
  check(G, 'live plot: current-state dot moves with the state', dot0.join() !== dot1.join() && dot1.every((v) => Number.isFinite(Number(v))), `${dot0} → ${dot1}`);
  const dark = await page.waitForFunction(() => window.__CIM.chain().lit.length === 0, null, { timeout: 4000 }).then(() => true, () => false);
  check(G, 'chain: links go dark again when nothing changes', dark);

  // energy: continuous evolution keeps the warming link lit; plot dot follows model time
  await page.evaluate(() => window.__CIM.goBeat('energy', 'double'));
  await page.waitForTimeout(800);
  ch = await page.evaluate(() => window.__CIM.chain());
  const e1 = await dbg(page, 'energy');
  check(G, 'energy "double" beat sets 560 ppm and the model runs in time', e1.co2 === 560 && e1.playing, JSON.stringify({ co2: e1.co2, playing: e1.playing }));
  check(G, 'chain: warming evolves, so ΔR→ΔT links stay lit while it changes', ch.lit.includes(2) && ch.lit.includes(3), JSON.stringify(ch.lit));
  check(G, 'time indicator visible while the model runs', await page.locator('#g-year').isVisible());
  const R = (await dbg(page, 'energy')).R;
  const netLab = await page.locator('.label3d', { hasText: 'net gain' }).textContent();
  check(G, 'in-world label: net imbalance label tracks ΔR', Math.abs(parseFloat(netLab.replace(/[^\d.]/g, '')) - R) < 0.2, `${netLab} vs ${R.toFixed(2)}`);
  await page.evaluate(() => window.__CIM.goBeat('energy', 'disc'));
  await page.waitForTimeout(250);
  const sp1 = (await dbg(page, 'energy')).spread;
  await page.waitForTimeout(900);
  const sp2 = (await dbg(page, 'energy')).spread;
  check(G, 'disc→sphere morph evolves continuously (no jump)', sp1 < sp2 && sp2 <= 1, `${sp1.toFixed(2)} → ${sp2.toFixed(2)}`);
  await page.waitForTimeout(2500);
  await shot(page, 'm7-energy-disc.png');

  // drawers
  const why = page.locator('#beat-energy-disc .d-why > summary');
  await why.click();
  check(G, 'Why? drawer opens with a short mechanism', await page.locator('#beat-energy-disc .d-why p').isVisible());
  await page.locator('#beat-energy-disc .d-eq > summary').click();
  const eqTxt = await page.locator('#beat-energy-disc .d-eq').textContent();
  check(G, 'Equation drawer shows maths and the lecture slide', /S₀\/4/.test(eqTxt) && /Lecture: 01 Basics, slides? \d+/.test(eqTxt), eqTxt.slice(0, 120));
  const cites = await page.evaluate(() => [...document.querySelectorAll('.d-eq .cite')].map((c) => c.textContent));
  check(G, 'every Equation drawer cites a lecture slide', cites.length >= 8 && cites.every((c) => /slides? \d+/.test(c)), cites.length);
  await shot(page, 'm7-drawers.png');

  // ocean: camera moves to the top view on the transport beat; free play unlocks the dock
  await page.evaluate(() => window.__CIM.goBeat('ocean', 'transport'));
  await page.waitForTimeout(300);
  await settle();
  const oc = await page.evaluate(() => window.__CIM.cam());
  check(G, 'ocean transport beat looks down from above', oc[1] > 9, oc.map((x) => x.toFixed(1)).join(','));
  await shot(page, 'm7-ocean-top.png');
  await page.evaluate(() => window.__CIM.goBeat('ocean', '_free'));
  await page.waitForTimeout(200);
  check(G, 'free-play beat unlocks every control (no spotlight dimming)', await page.evaluate(() => document.getElementById('controlbar').classList.contains('free') && !document.querySelector('#controlbar .spot')));
  check(G, 'keyboard J/K step through beats', await (async () => { await page.locator('#story').focus(); await page.keyboard.press('k'); const a = await page.evaluate(() => window.__CIM.beat().beat); await page.keyboard.press('j'); const b = await page.evaluate(() => window.__CIM.beat().beat); return a === 'south' && b === '_free'; })());
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // reduced motion: camera cuts instead of gliding
  const rm = await open({ reducedMotion: 'reduce' });
  await rm.page.evaluate(() => window.__CIM.goBeat('earth', 'arctic'));
  check(G, 'reduced motion: beat camera change is instant', !(await rm.page.evaluate(() => window.__CIM.flying())));
  check(G, 'reduced motion: card transitions disabled', await rm.page.evaluate(() => ['0s', ''].includes(getComputedStyle(document.querySelector('.beat .card')).transitionDuration)));
  check(G, 'reduced motion: no errors', rm.errors.length === 0, rm.errors.join('|'));
  await rm.ctx.close();

  // no WebGL: story still drives chapters and chain
  const nw = await open({ noWebGL: true });
  await nw.page.evaluate(() => window.__CIM.goBeat('energy', 'double'));
  await nw.page.waitForFunction(() => window.__CIM.chain().values[0] === '560 ppm', null, { timeout: 4000 }).catch(() => {});
  const nwc = await nw.page.evaluate(() => window.__CIM.chain());
  check(G, 'no-WebGL: beats still switch chapters and drive state', (await nw.page.evaluate(() => window.__CIM.scene())) === 'energy' && nwc.values[0] === '560 ppm', JSON.stringify(nwc.values));
  check(G, 'no-WebGL: 2D diagram visible with notice', await nw.page.locator('#stage-2d svg').isVisible());
  await shot(nw.page, 'm7-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  // mobile: stage pinned on top, story card visible beneath, no overflow
  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mo.page.evaluate(() => window.__CIM.goBeat('energy', 'disc'));
  await mo.page.waitForTimeout(800);
  const lay = await mo.page.evaluate(() => {
    const st = document.getElementById('stage').getBoundingClientRect();
    const card = document.querySelector('.beat.active .card').getBoundingClientRect();
    return { stageBottom: st.bottom, cardTop: card.top, cardBottom: card.bottom, h: innerHeight, ov: document.documentElement.scrollWidth - innerWidth };
  });
  check(G, 'mobile: active card sits fully below the pinned stage', lay.cardTop >= lay.stageBottom - 1 && lay.cardBottom <= lay.h + 1, JSON.stringify(lay));
  check(G, 'mobile: no horizontal overflow', lay.ov <= 0, lay.ov);
  await shot(mo.page, 'm7-mobile-energy.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}
