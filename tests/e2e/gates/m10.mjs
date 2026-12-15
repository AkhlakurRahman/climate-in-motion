// M10 · Sea ice in the browser: no growth at/above T_f, Stefan √t growth integrated in the UI, thinner/colder grows faster,
// melt above 0 °C, free drift right of the wind in the north and left in the south, in-world labels, plot dot, fallbacks.
import * as I from '../../../src/science/seaice.js';

export async function gateM10({ open, check, dbg, shot }) {
  const G = 'M10';
  const { ctx, page, external, errors } = await open();
  const api = (fn, arg) => page.evaluate(([f, a]) => window.__CIM.api('seaice')[f](a), [fn, arg]);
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

  check(G, 'sea-ice chapter exists as chapter 6', await page.evaluate(() => window.__CIM.goBeat('seaice', '_open') && window.__CIM.scene() === 'seaice'));
  await page.waitForTimeout(400);
  let d = await dbg(page, 'seaice');
  check(G, 'model time runs (day counter advances and is visible)', await (async () => { const d0 = d.day; await page.waitForTimeout(700); return (await dbg(page, 'seaice')).day > d0 && await page.locator('#si-day').isVisible(); })());

  await api('pause');
  for (const Ta of [I.TF, -1, 0]) {
    await api('set', { Ta, h: 0.8 }); await api('run', 60);
    d = await dbg(page, 'seaice');
    check(G, `no growth when T_a = ${Ta} °C ≥ T_f (h stays 0.8 m)`, Math.abs(d.h - 0.8) < 1e-12 && d.rate === 0, d.h);
  }
  await api('set', { Ta: -20, h: 0.1 }); await api('run', 100);
  d = await dbg(page, 'seaice');
  const stefan = Math.sqrt(0.01 + (2 * I.KI * (I.TF + 20) * 100 * 86400) / (I.RHO_I * I.LF));
  check(G, 'integrated thickness follows Stefan’s law h² − h₀² ∝ freezing-degree days', Math.abs(d.h - stefan) < 1e-6, `${d.h.toFixed(4)} vs ${stefan.toFixed(4)} m`);
  check(G, 'freezing-degree days shown equal (T_f − T_a) × days', Math.abs(d.fdd - 18.2 * 100) < 1e-6, d.fdd);
  await api('set', { Ta: -20, h: 0.5 }); const r05 = (await dbg(page, 'seaice')).rate;
  await api('set', { Ta: -20, h: 2.0 }); const r2 = (await dbg(page, 'seaice')).rate;
  check(G, 'thinner ice grows faster (0.5 m grows 4× faster than 2 m)', Math.abs(r05 / r2 - 4) < 1e-9, r05 / r2);
  await api('set', { Ta: -30, h: 1 }); const rc = (await dbg(page, 'seaice')).rate;
  await api('set', { Ta: -10, h: 1 }); const rw = (await dbg(page, 'seaice')).rate;
  check(G, 'colder air grows ice faster', rc > rw && rw > 0, `${rc} vs ${rw}`);
  await api('set', { Ta: -20, h: 1.6 });
  await page.waitForTimeout(300);
  d = await dbg(page, 'seaice');
  check(G, '3D floe thickness follows h', d.floeScale !== null && Math.abs(d.floeScale - d.h) < 1e-9, `${d.floeScale} vs ${d.h}`);
  const hl = await page.locator('#stage-3d .label3d', { hasText: 'thick' }).first().textContent();
  check(G, 'in-world thickness label shows the live value', hl.includes(d.h.toFixed(2)), hl);
  await api('set', { Ta: 3, h: 1.5 }); await api('run', 10);
  d = await dbg(page, 'seaice');
  check(G, 'melt season: above 0 °C the ice thins (1.5 m − 3 K × 10 d × melt factor)', Math.abs(d.h - (1.5 - I.MELT_PER_K_DAY * 30)) < 1e-9, d.h);

  // drift: north wind ⇒ deflection by hemisphere
  await api('set', { Ta: -20, h: 1.5, wind: 10, windDir: 90, hemi: 'N' });
  d = await dbg(page, 'seaice');
  check(G, 'Northern Hemisphere: drift deflected to the right of the wind', d.angle < -5 && d.angle > -60, d.angle);
  check(G, 'drift speed is ≈ 1–3 % of the wind speed', d.speed / 10 > 0.01 && d.speed / 10 < 0.03, d.speed);
  const nAngle = d.angle;
  await page.evaluate(() => window.__CIM.goBeat('seaice', 'drift'));
  await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  await page.waitForTimeout(600);
  const dl = await page.locator('#stage-3d .label3d', { hasText: '°' }).allTextContents();
  const dNow = await dbg(page, 'seaice');
  check(G, 'in-world drift label shows “right of wind” with the live angle', dl.some((t) => /right of wind/.test(t) && Math.abs(Number((t.match(/(\d+)°/) || [])[1]) - Math.abs(dNow.angle)) <= 1), dl.join(' | ') + ` vs ${dNow.angle}`);
  check(G, 'wind control spotlighted at the drift beat', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'si-wind'));
  await shot(page, 'm10-drift-north.png');
  await page.evaluate(() => window.__CIM.goBeat('seaice', 'south'));
  await page.waitForFunction(() => window.__CIM.debug('seaice').hemi === 'S', null, { timeout: 5000 });
  d = await dbg(page, 'seaice');
  // thickness keeps evolving while time runs, so compare with the module's NH angle at the same thickness and wind
  const ang = (a, b) => (Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180) / Math.PI;
  const nSame = ang(d.wind, I.freeDrift({ ua: d.wind, uo: [0, 0], h: d.h, lat: Math.abs(d.lat) }).u);
  check(G, 'Southern Hemisphere: same wind, drift deflected to the left by the mirror angle', d.lat < 0 && d.angle > 5 && Math.abs(d.angle + nSame) < 1e-6, `${d.angle} vs −(${nSame})`);
  await page.waitForTimeout(1500);
  await shot(page, 'm10-drift-south.png');

  // growth beats: chain, spotlight, plot dot, equation citation
  await page.evaluate(() => window.__CIM.goBeat('seaice', 'freeze'));
  await page.waitForTimeout(300);
  check(G, 'air-temperature slider spotlighted at the freeze beat', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'si-Ta'));
  const cx0 = await page.evaluate(() => document.querySelector('#plot .marker circle')?.getAttribute('cx'));
  await page.waitForTimeout(1200);
  const cx1 = await page.evaluate(() => document.querySelector('#plot .marker circle')?.getAttribute('cx'));
  check(G, 'growth plot dot moves as model time runs', cx0 && cx1 && cx0 !== cx1, `${cx0} → ${cx1}`);
  check(G, 'growth plot shows the √t (Stefan) curve', await page.evaluate(() => /√t|Stefan/.test(document.querySelector('#plot').textContent)));
  await page.locator('#si-Ta').fill('-35');
  check(G, 'chain lights from air temperature when T_a changes', await page.waitForFunction(() => window.__CIM.chain().lit.includes(0), null, { timeout: 4000 }).then(() => true, () => false));
  await page.locator('#beat-seaice-freeze .d-eq > summary').click();
  check(G, 'growth Equation cites 05 Cryosphere slide 3', /05 Cryosphere, slide 3/.test(await page.locator('#beat-seaice-freeze .d-eq').textContent()));
  await page.waitForTimeout(1500);
  await shot(page, 'm10-freeze.png');
  for (const beat of ['freeze', 'thick', 'melt', 'drift', 'south']) {
    await page.evaluate((b) => window.__CIM.goBeat('seaice', b), beat);
    await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
    await page.waitForTimeout(500);
    const c = await labelClashes();
    check(G, `labels readable at beat "${beat}" (no overlap with plot, chain, story card or dock)`, c.length === 0, c.join('; '));
  }
  await page.keyboard.press('t');
  const txt = await page.locator('#stage-text').textContent();
  check(G, 'text view reports thickness, growth rate and drift angle', /Ice thickness/.test(txt) && /Growth rate/.test(txt) && /Drift/.test(txt));
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true });
  await nw.page.evaluate(() => window.__CIM.goBeat('seaice', 'drift'));
  await nw.page.waitForTimeout(800);
  const lab = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: SVG floe with live thickness and drift angle', /thick/.test(lab) && /right of the wind|left of the wind/.test(lab), lab);
  await shot(nw.page, 'm10-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mo.page.evaluate(() => window.__CIM.goBeat('seaice', 'thick'));
  await mo.page.waitForTimeout(1500);
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  const clash = await mo.page.evaluate(() => {
    const els = [...document.querySelectorAll('#controlbar input[type=range], #controlbar .slider > label, #controlbar .pill-row > button, #controlbar .play, #controlbar .yearbox, #controlbar .chip')].filter((e) => e.getBoundingClientRect().width > 0);
    const name = (e) => e.id || e.htmlFor || e.textContent.trim().slice(0, 16);
    const out = [];
    for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
      const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
      if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name(els[i])} × ${name(els[j])}`);
    }
    return out;
  });
  check(G, 'mobile: controls do not overlap each other', clash.length === 0, clash.join('; '));
  await shot(mo.page, 'm10-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}
