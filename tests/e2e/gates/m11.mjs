// M11 · Ice sheet & sea level in the browser: mass balance → sea level (slide-13 SLE), signs, floating shelf ≈ no rise,
// thermosteric expansion (04 slide 5), lecture budget, in-world labels, plot dot, fallbacks, mobile.
import * as S from '../../../src/science/icesheet.js';

export async function gateM11({ open, check, dbg, shot }) {
  const G = 'M11';
  const { ctx, page, external, errors } = await open();
  const api = (fn, arg) => page.evaluate(([f, a]) => window.__CIM.api('icesheet')[f](a), [fn, arg]);
  const labelClashes = () => page.evaluate(() => {
    const vis = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
    const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const blockers = ['#plot', '#chain', '.beat.active .card', '#controlbar'].map((s) => document.querySelector(s)).filter(vis).map((e) => [e.id || e.className, e.getBoundingClientRect()]);
    const labels = [...document.querySelectorAll('#stage-3d .label3d')].filter(vis);
    const out = [];
    for (const l of labels) {
      const r = l.getBoundingClientRect();
      for (const [n, b] of blockers) if (hit(r, b)) out.push(`${l.textContent.trim().slice(0, 24)} × ${n}`);
    }
    for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) {
      if (hit(labels[i].getBoundingClientRect(), labels[j].getBoundingClientRect())) out.push(`${labels[i].textContent.trim().slice(0, 18)} × ${labels[j].textContent.trim().slice(0, 18)}`);
    }
    return out;
  });
  const near = (a, b, tol = 1e-9) => Math.abs(a - b) < tol;

  check(G, 'ice-sheet chapter exists as chapter 7', await page.evaluate(() => window.__CIM.goBeat('icesheet', '_open') && window.__CIM.scene() === 'icesheet'));
  await page.waitForTimeout(400);
  let d = await dbg(page, 'icesheet');
  check(G, 'model time runs (year counter advances and is visible)', await (async () => { const y0 = d.year; await page.waitForTimeout(800); return (await dbg(page, 'icesheet')).year > y0 && await page.locator('#is-year').isVisible(); })());

  await api('pause');
  await api('set', { acc: 600, melt: 300, calving: 300, heat: 0, reset: true }); await api('run', 10);
  d = await dbg(page, 'icesheet');
  check(G, 'balanced sheet (snowfall = melt + calving): no mass change, no sea-level change', d.massGt === 0 && d.slIce === 0, `${d.massGt} Gt, ${d.slIce} mm`);
  await api('set', { acc: 600, melt: 550, calving: 300, reset: true }); await api('run', 10);
  d = await dbg(page, 'icesheet');
  check(G, 'melt > snowfall − calving: sheet loses 250 Gt/yr × 10 yr and the sea rises by 2500 Gt × SLE', near(d.massGt, -2500, 1e-6) && near(d.slIce, 2500 * S.mmPerGt()) && d.slIce > 0, `${d.massGt} Gt, ${d.slIce} mm`);
  await api('set', { acc: 800, melt: 200, calving: 300, reset: true }); await api('run', 10);
  d = await dbg(page, 'icesheet');
  check(G, 'snowfall > melt + calving: sheet gains mass and the sea falls', d.massGt > 0 && d.slIce < 0, `${d.massGt} Gt, ${d.slIce} mm`);
  await api('set', { acc: 0, melt: 1000, calving: 0, reset: true }); await api('run', 1);
  d = await dbg(page, 'icesheet');
  check(G, '1000 Gt of land ice lost → sea level +2.80 mm (slide 13: Δh = Δm/(ρ_w A_o))', near(d.slIce, 1000 * S.mmPerGt()) && d.slIce.toFixed(2) === '2.80', d.slIce);
  check(G, 'sea-level readout shows +2.80 mm', /\+2\.80 mm/.test(await page.locator('#is-chips').textContent()));

  await api('set', { acc: 600, melt: 300, calving: 300, heat: 0, reset: true }); await api('meltShelf'); await api('run', 20);
  d = await dbg(page, 'icesheet');
  const grounded = d.shelfMeltedGt * S.mmPerGt();
  check(G, 'floating shelf melts completely in model time', d.shelfLeft === 0 && d.shelfMeltedGt === d.shelfGt && d.shelfGt > 0, `${d.shelfLeft} left of ${d.shelfGt}`);
  check(G, 'floating shelf melt adds only the fresh-vs-salt difference (< 3 % of the same mass on land)', near(d.slShelf, S.floatingMeltRise(d.shelfMeltedGt * 1e12) * 1000) && d.slShelf > 0 && d.slShelf / grounded < 0.03 && d.slIce === 0, `${d.slShelf} vs ${grounded} mm`);

  await api('set', { acc: 600, melt: 300, calving: 300, heat: 1, reset: true }); await api('run', 10);
  d = await dbg(page, 'icesheet');
  check(G, 'ocean heat uptake 10²² J/yr × 10 yr → thermosteric rise ε ΔH (04 slide 5)', near(d.heatJ, 1e23, 1) && near(d.slThermo, S.thermostericRise(1e23) * 1000) && d.slIce === 0, `${d.slThermo} mm`);
  await api('set', { acc: 600, melt: 450, calving: 300, heat: 1, reset: true }); await api('meltShelf'); await api('run', 10);
  d = await dbg(page, 'icesheet');
  check(G, 'total sea level = ice sheet + floating shelf + thermal expansion', near(d.total, d.slIce + d.slShelf + d.slThermo) && d.slIce > 0 && d.slThermo > 0, JSON.stringify([d.total, d.slIce, d.slShelf, d.slThermo]));
  await page.waitForTimeout(300);
  d = await dbg(page, 'icesheet');
  check(G, '3D sea-level gauge follows the computed total', d.gaugeMm !== null && near(d.gaugeMm, d.total), `${d.gaugeMm} vs ${d.total}`);
  const lt = (await page.locator('#stage-3d .label3d').allTextContents()).join(' | ');
  check(G, 'in-world labels show live snowfall and sea level', lt.includes(`${d.acc.toFixed(0)} Gt/yr`) && lt.includes(`${d.total.toFixed(1)} mm`), lt);

  // beats: spotlight, chain, plot dot, citations, lecture budget
  await api('set', { acc: 600, melt: 300, calving: 300, heat: 0, reset: true });
  await page.evaluate(() => window.__CIM.goBeat('icesheet', 'melt'));
  await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  check(G, 'melt slider spotlighted at the melt beat', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'is-melt'));
  const cx0 = await page.evaluate(() => document.querySelector('#plot .marker circle')?.getAttribute('cx'));
  await page.waitForTimeout(1500);
  const cx1 = await page.evaluate(() => document.querySelector('#plot .marker circle')?.getAttribute('cx'));
  check(G, 'sea-level plot dot moves as model time runs', cx0 && cx1 && cx0 !== cx1, `${cx0} → ${cx1}`);
  check(G, 'plot is about sea level', await page.evaluate(() => /sea level/i.test(document.querySelector('#plot').textContent)));
  await page.locator('#is-melt').fill('700');
  check(G, 'chain lights from melt when melt changes', await page.waitForFunction(() => window.__CIM.chain().lit.includes(1), null, { timeout: 4000 }).then(() => true, () => false));
  await page.locator('#beat-icesheet-melt .d-eq > summary').click();
  check(G, 'melt Equation cites 05 Cryosphere slide 13', /05 Cryosphere, slide 13/.test(await page.locator('#beat-icesheet-melt .d-eq').textContent()));
  await page.waitForTimeout(1200);
  await shot(page, 'm11-melt.png');
  await page.evaluate(() => window.__CIM.goBeat('icesheet', 'float'));
  await page.waitForTimeout(400);
  check(G, 'shelf control spotlighted at the float beat', await page.evaluate(() => document.querySelector('#controlbar .spot')?.id === 'is-shelf' || document.querySelector('#controlbar .spot #is-shelf') !== null));
  await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  await page.waitForTimeout(1500);
  await shot(page, 'm11-float.png');
  await page.evaluate(() => window.__CIM.goBeat('icesheet', 'budget'));
  await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  await page.waitForTimeout(600);
  d = await dbg(page, 'icesheet');
  const bt = (await page.locator('#stage-3d .label3d').allTextContents()).join(' | ') + ' ' + await page.locator('#plot').textContent();
  check(G, 'budget beat shows the lecture budget: 3.2 mm/yr with a 1.9 mm/yr thermosteric remainder', d.mode === 'lecture' && /3\.2/.test(bt) && /1\.9/.test(bt) && /0\.6/.test(bt), bt.slice(0, 300));
  await page.locator('#beat-icesheet-expand .d-eq > summary').click();
  check(G, 'expansion Equation cites 04 Ocean thermodynamics slide 5', /04 Ocean thermodynamics, slide 5/.test(await page.locator('#beat-icesheet-expand .d-eq').textContent()));
  await page.evaluate(() => window.__CIM.goBeat('icesheet', 'budget'));
  await page.waitForTimeout(1200);
  await shot(page, 'm11-budget.png');
  for (const beat of ['balance', 'melt', 'float', 'expand', 'budget']) {
    await page.evaluate((b) => window.__CIM.goBeat('icesheet', b), beat);
    await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
    await page.waitForTimeout(600);
    const c = await labelClashes();
    check(G, `labels readable at beat "${beat}" (no overlap with plot, chain, story card, dock or each other)`, c.length === 0, c.join('; '));
  }
  await page.keyboard.press('t');
  const txt = await page.locator('#stage-text').textContent();
  check(G, 'text view reports mass balance, sea level and thermal expansion', /Mass balance/.test(txt) && /Sea level/.test(txt) && /Thermal expansion/.test(txt), txt.slice(0, 200));
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true });
  await nw.page.evaluate(() => window.__CIM.goBeat('icesheet', 'melt'));
  await nw.page.waitForTimeout(800);
  const lab = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: SVG ice sheet with live mass balance and sea level', /Gt/.test(lab || '') && /sea level/i.test(lab || '') && /mm/.test(lab || ''), lab);
  await shot(nw.page, 'm11-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mo.page.evaluate(() => window.__CIM.goBeat('icesheet', 'melt'));
  await mo.page.waitForTimeout(1500);
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  const clash = await mo.page.evaluate(() => {
    const els = [...document.querySelectorAll('#controlbar input[type=range], #controlbar .slider > label, #controlbar .pill-row > button, #controlbar button.choice, #controlbar .play, #controlbar .yearbox, #controlbar .chip')].filter((e) => e.getBoundingClientRect().width > 0);
    const uniq = [...new Set(els)];
    const name = (e) => e.id || e.htmlFor || e.textContent.trim().slice(0, 16);
    const out = [];
    for (let i = 0; i < uniq.length; i++) for (let j = i + 1; j < uniq.length; j++) {
      if (uniq[i].contains(uniq[j]) || uniq[j].contains(uniq[i])) continue;
      const a = uniq[i].getBoundingClientRect(), b = uniq[j].getBoundingClientRect();
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name(uniq[i])} × ${name(uniq[j])}`);
    }
    return out;
  });
  check(G, 'mobile: controls do not overlap each other', clash.length === 0, clash.join('; '));
  await shot(mo.page, 'm11-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}
