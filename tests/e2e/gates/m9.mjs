// M9 · Stommel two-box in the browser: analytic steady state, reversal (flow particles), hysteresis via the UI,
// salt conservation, continuous forcing ramp, bifurcation plot with live dot, beats, fallbacks.
import * as M from '../../../src/science/stommel.js';

export async function gateM9({ open, check, dbg, shot }) {
  const G = 'M9';
  const { ctx, page, external, errors } = await open();
  const api = (fn, arg) => page.evaluate(([f, a]) => window.__CIM.api('stommel')[f](a), [fn, arg]);
  // in-world labels must stay readable: none may sit under the plot card, the chain or the active story card
  const labelClashes = () => page.evaluate(() => {
    const vis = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const blockers = ['#plot', '#chain', '.beat.active .card', '#controlbar'].map((s) => document.querySelector(s)).filter(vis).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
    const out = [];
    for (const l of document.querySelectorAll('#stage-3d .label3d')) {
      if (!vis(l)) continue;
      const r = l.getBoundingClientRect();
      for (const [n, b] of blockers) if (hit(r, b)) out.push(`${l.textContent.trim().slice(0, 24)} × ${n}`);
    }
    return out;
  });
  check(G, 'Stommel chapter exists as chapter 5', await page.evaluate(() => window.__CIM.goBeat('stommel', '_open') && window.__CIM.scene() === 'stommel'));
  await page.waitForTimeout(400);
  let d = await dbg(page, 'stommel');
  check(G, 'starts in the present-day thermal mode (q > 0, sinking in the polar box)', d.q > 0 && d.sink === 'polar', JSON.stringify({ q: d.qSv, sink: d.sink }));
  check(G, 'model time runs (time indicator advances)', await (async () => { const y0 = d.year; await page.waitForTimeout(600); return (await dbg(page, 'stommel')).year > y0 && await page.locator('#st-year').isVisible(); })());

  // analytic steady state (thermal branch) at E = 0.1
  await api('pause');
  await api('set', { E: 0.1, mode: 'both' });
  await api('run', 4000);
  d = await dbg(page, 'stommel');
  const an = M.steadyStates(0.1)[0];
  check(G, 'integrated state matches the analytic thermal steady state (x and q)', Math.abs(d.x - an.x) < 1e-5 && Math.abs(d.q / d.qT - an.qRel) < 1e-5, `x ${d.x.toFixed(5)} vs ${an.x.toFixed(5)}`);
  const salt0 = d.salt;

  // hysteresis through the UI state: up past the tipping point, back to the same forcing, then below zero
  await api('set', { E: 0.3 }); await api('run', 4000);
  const collapsed = await dbg(page, 'stommel');
  check(G, 'beyond the tipping point the overturning reverses (q < 0, sinking in the tropics)', collapsed.q < 0 && collapsed.sink === 'tropics', collapsed.qSv);
  await api('set', { E: 0.1 }); await api('run', 4000);
  const back = await dbg(page, 'stommel');
  const sal = M.steadyStates(0.1).find((r) => r.branch === 'saline');
  check(G, 'hysteresis: back at E = 0.1 the loop stays reversed, on the analytic saline branch', back.q < 0 && Math.abs(back.x - sal.x) < 1e-5, `x ${back.x.toFixed(5)} vs ${sal.x.toFixed(5)}`);
  await api('set', { E: -0.05 }); await api('run', 4000);
  const rec = await dbg(page, 'stommel');
  check(G, 'hysteresis: only below zero fresh water does the thermal loop recover (q > 0)', rec.q > 0, rec.qSv);
  check(G, 'salt conserved through the whole loop (S₁ + S₂ constant)', Math.abs(rec.salt - salt0) < 1e-9, rec.salt - salt0);

  // thermal-only vs saline-only: particles reverse
  await page.evaluate(() => window.__CIM.goBeat('stommel', 'thermal'));
  await page.waitForFunction(() => window.__CIM.debug('stommel').wb === 0, null, { timeout: 5000 });
  await api('set', { E: 0.1 });
  let p0 = (await dbg(page, 'stommel')).particle0; await page.waitForTimeout(500); let p1 = (await dbg(page, 'stommel')).particle0;
  d = await dbg(page, 'stommel');
  check(G, 'temperature only: q > 0, particles move poleward at the surface', d.mode === 'thermal' && d.q > 0 && p1 > p0, `${d.qSv} ${p0} → ${p1}`);
  await page.waitForTimeout(1200);
  await shot(page, 'm9-thermal-only.png');
  await page.evaluate(() => window.__CIM.goBeat('stommel', 'saline'));
  await page.waitForFunction(() => { const x = window.__CIM.debug('stommel'); return x.wa === 0 && x.wb === 1; }, null, { timeout: 5000 });
  await api('run', 300);
  p0 = (await dbg(page, 'stommel')).particle0; await page.waitForTimeout(500); p1 = (await dbg(page, 'stommel')).particle0;
  d = await dbg(page, 'stommel');
  check(G, 'salt only: the loop runs backwards (q < 0) and the particles reverse', d.mode === 'saline' && d.q < 0 && p1 < p0 && d.sink === 'tropics', `${d.qSv} ${p0} → ${p1}`);
  const ql = await page.locator('.label3d', { hasText: 'Sv' }).first().textContent();
  check(G, 'in-world q label shows the live reversed flow', /reversed/.test(ql) && ql.includes(Math.abs(d.qSv).toFixed(1)), ql);
  await page.waitForTimeout(1200);
  await shot(page, 'm9-saline-only.png');

  // fresh-water beat ramps H continuously and the chain lights from "Freshwater H"
  await page.evaluate(() => window.__CIM.goBeat('stommel', 'fresh'));
  const h1 = (await dbg(page, 'stommel')).HSv; await page.waitForTimeout(400); const h2 = (await dbg(page, 'stommel')).HSv;
  const goal = M.freshwaterSv(M.H_of(0.2, M.defaults()), M.defaults());
  check(G, 'fresh-water beat ramps H continuously toward its goal', h2 !== h1 && Math.abs(h2 - goal) <= Math.abs(h1 - goal), `${h1.toFixed(3)} → ${h2.toFixed(3)} (goal ${goal.toFixed(3)})`);
  check(G, 'chain lights downstream of the fresh-water node', await page.waitForFunction(() => window.__CIM.chain().lit.includes(0), null, { timeout: 4000 }).then(() => true, () => false));
  check(G, 'fresh-water slider spotlighted', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'st-H'));

  // plot: bistable band, unstable branch, live dot that moves with the state
  const plot = await page.evaluate(() => ({ band: !!document.querySelector('#plot .band'), dashed: !!document.querySelector('#plot path.pipe'), cx: document.querySelector('#plot .marker circle')?.getAttribute('cx') }));
  check(G, 'bifurcation plot shows the bistable band and the dashed unstable branch', plot.band && plot.dashed, JSON.stringify(plot));
  await page.waitForTimeout(900);
  const cx2 = await page.evaluate(() => document.querySelector('#plot .marker circle').getAttribute('cx'));
  check(G, 'plot dot moves as the fresh water ramps', cx2 !== plot.cx, `${plot.cx} → ${cx2}`);
  await page.evaluate(() => window.__CIM.goBeat('stommel', 'tip'));
  await page.locator('#beat-stommel-tip .d-eq > summary').click();
  check(G, 'tipping Equation cites 03 Ocean slide 7', /03 Ocean, slide 7/.test(await page.locator('#beat-stommel-tip .d-eq').textContent()));
  await page.waitForTimeout(2500);
  await shot(page, 'm9-tipping.png');
  for (const beat of ['boxes', 'thermal', 'saline', 'fresh', 'tip']) {
    await page.evaluate((b) => window.__CIM.goBeat('stommel', b), beat);
    await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
    await page.waitForTimeout(500);
    const c = await labelClashes();
    check(G, `labels readable at beat "${beat}" (no overlap with plot, chain or story card)`, c.length === 0, c.join('; '));
  }
  await page.keyboard.press('t');
  check(G, 'text view reports q, salt total and forcing', /Overturning q/.test(await page.locator('#stage-text').textContent()) && /conserved/.test(await page.locator('#stage-text').textContent()));
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true });
  await nw.page.evaluate(() => window.__CIM.goBeat('stommel', 'boxes'));
  await nw.page.waitForTimeout(800);
  const lab = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: SVG boxes with live temperatures, salinities and q', /Overturning -?\d+\.\d sverdrup/.test(lab) && /salinity/.test(lab), lab);
  await shot(nw.page, 'm9-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mo.page.evaluate(() => window.__CIM.goBeat('stommel', 'fresh'));
  await mo.page.waitForTimeout(1500);
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await shot(mo.page, 'm9-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}
