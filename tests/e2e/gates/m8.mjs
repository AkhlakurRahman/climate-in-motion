// M8 · seawater density lab in the browser: EOS signs, range, neutral depth, continuous parcel motion,
// story beats, chain, plot dot, labels, fallbacks.
import * as D from '../../../src/science/density.js';

export async function gateM8({ open, check, dbg, shot }) {
  const G = 'M8';
  const { ctx, page, external, errors } = await open();
  const api = (o) => page.evaluate((x) => window.__CIM.api('density').set(x), o);
  check(G, 'density chapter exists as chapter 4', await page.evaluate(() => window.__CIM.goBeat('density', '_open') && window.__CIM.scene() === 'density'));
  await page.waitForTimeout(300);
  let d = await dbg(page, 'density');
  check(G, 'surface parcel with surface water properties is neutral at the surface', d.z === 0 && Math.abs(d.neutral) < 1 && d.state === 'at rest', JSON.stringify(d));

  // EOS signs through the UI sliders (same depth, compare in-situ density)
  await api({ T: 10, S: 35, z: 1000 });
  const base = (await dbg(page, 'density')).rho;
  await api({ T: 14, S: 35, z: 1000 });
  check(G, 'sign: warmer → lighter (∂ρ/∂T < 0)', (await dbg(page, 'density')).rho < base);
  await api({ T: 10, S: 36, z: 1000 });
  check(G, 'sign: saltier → denser (∂ρ/∂S > 0)', (await dbg(page, 'density')).rho > base);
  await api({ T: 10, S: 35, z: 2000 });
  d = await dbg(page, 'density');
  check(G, 'sign: deeper → denser in situ (∂ρ/∂p > 0)', d.rho > base, `${d.rho} vs ${base}`);
  // the parcel keeps moving after api(); compare at the depth sampled in the same debug snapshot
  check(G, 'pressure cancels: UI Δρ equals σ_parcel − σ_water(z) (no pressure term)', Math.abs(d.drho - (D.sigma(d.T, d.S) - D.ambientSigma(d.z))) < 1e-9 && Math.abs(d.z - 2000) < 50, `${d.drho} vs ${D.sigma(d.T, d.S) - D.ambientSigma(d.z)} at z ${d.z}`);
  for (const [T, S, z] of [[-2, 40, 3000], [30, 30, 0], [-2, 30, 3000], [30, 40, 0]]) {
    await api({ T, S, z });
    const r = (await dbg(page, 'density')).rho;
    check(G, `range: ρ(${T} °C, ${S}, ${z} m) = ${r.toFixed(1)} inside 1000–1050`, r >= 1000 && r <= 1050);
  }

  // neutral level: a cooled surface parcel sinks continuously and stops at the predicted depth
  await page.evaluate(() => window.__CIM.goBeat('density', 'parcel'));
  await page.waitForFunction(() => window.__CIM.debug('density').T > 17.5, null, { timeout: 8000 });
  await api({ T: 4, S: D.ambient(0).S, z: 0 });
  const zs = [];
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(350); zs.push((await dbg(page, 'density')).z); }
  check(G, 'cooled parcel sinks continuously (several intermediate depths, monotonic)', zs.every((z, i) => i === 0 || z >= zs[i - 1]) && new Set(zs.map((z) => Math.round(z))).size >= 3 && zs.at(-1) > 0 && zs.at(-1) < D.neutralDepth(4, D.ambient(0).S), zs.map((z) => z.toFixed(0)).join(' → '));
  await page.evaluate(() => window.__CIM.api('density').settle());
  d = await dbg(page, 'density');
  check(G, 'parcel comes to rest at its neutral depth (≈ 2350 m for 4 °C)', d.state === 'at rest' && Math.abs(d.z - d.neutral) < 1 && d.neutral > 2000 && d.neutral < 2700, `${d.z.toFixed(1)} / ${d.neutral.toFixed(1)}`);
  check(G, 'Δρ ≈ 0 at the neutral depth', Math.abs(d.drho) < 0.01, d.drho);
  await page.waitForTimeout(500);
  check(G, '3D parcel sits at its model depth', Math.abs(d.parcelY - (2.8 - d.z / 3000 * 5.6)) < 0.02, d.parcelY);
  const lab = await page.locator('.label3d', { hasText: 'neutral depth' }).textContent();
  check(G, 'in-world label shows the live neutral depth', lab.includes(`${d.neutral.toFixed(0)} m`), lab);
  const pl = await page.locator('.label3d', { hasText: 'g/kg' }).textContent();
  check(G, 'in-world parcel label shows its live density', pl.includes(d.rho.toFixed(2)), pl);
  await shot(page, 'm8-neutral.png');

  // a parcel released too deep rises back
  await api({ z: 2950 });
  await page.waitForTimeout(500);
  d = await dbg(page, 'density');
  check(G, 'a parcel below its neutral depth rises', d.state === 'rising' && d.z < 2950, `${d.state} ${d.z}`);

  // story beats drive state continuously; chain and plot follow
  await api({ T: 18, z: 0 });
  await page.evaluate(() => window.__CIM.goBeat('density', 'cool'));
  const T1 = (await dbg(page, 'density')).T;
  await page.waitForTimeout(400);
  const T2 = (await dbg(page, 'density')).T;
  check(G, 'cool beat lowers T continuously (in-between value, no jump)', T2 < T1 && T2 > 4, `${T1} → ${T2}`);
  const lit = await page.waitForFunction(() => window.__CIM.chain().lit.length >= 1, null, { timeout: 4000 }).then(() => true, () => false);
  check(G, 'chain lights while the parcel changes', lit, JSON.stringify(await page.evaluate(() => window.__CIM.chain())));
  check(G, 'cool beat spotlights the temperature slider', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'd-T'));
  await page.waitForFunction(() => window.__CIM.debug('density').T <= 4.01, null, { timeout: 8000 });
  await page.waitForTimeout(1500);
  const cy0 = await page.evaluate(() => document.querySelector('#plot .marker circle').getAttribute('cy'));
  await page.waitForTimeout(800);
  const cy1 = await page.evaluate(() => document.querySelector('#plot .marker circle').getAttribute('cy'));
  check(G, 'profile plot dot follows the sinking parcel', Number(cy1) >= Number(cy0), `${cy0} → ${cy1}`);
  await shot(page, 'm8-cool-sinking.png');
  await page.evaluate(() => window.__CIM.goBeat('density', 'pressure'));
  await page.locator('#beat-density-pressure .d-eq > summary').click();
  check(G, 'pressure beat equation cites 03 Ocean slide 1', /03 Ocean, slide 1/.test(await page.locator('#beat-density-pressure .d-eq').textContent()));
  check(G, 'depth slider spotlighted on the pressure beat', await page.evaluate(() => document.querySelector('#controlbar .spot input')?.id === 'd-z'));
  await page.waitForTimeout(1800);
  await shot(page, 'm8-pressure.png');
  await page.keyboard.press('t');
  const tv = await page.locator('#stage-text').textContent();
  check(G, 'text view lists densities and neutral depth with units', /kg m⁻³/.test(tv) && /Neutral depth/.test(tv));
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true });
  await nw.page.evaluate(() => window.__CIM.goBeat('density', 'cool'));
  await nw.page.waitForTimeout(1500);
  const svg = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: SVG column with live parcel depth and neutral depth', /parcel at \d+ metres/.test(svg) && /neutral depth \d+/.test(svg), svg);
  await shot(nw.page, 'm8-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  await mo.page.evaluate(() => window.__CIM.goBeat('density', 'salt'));
  await mo.page.waitForTimeout(1500);
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0);
  await shot(mo.page, 'm8-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}
