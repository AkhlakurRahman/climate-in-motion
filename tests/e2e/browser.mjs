// Browser QA harness for dist/index.html (Playwright + cached Chromium, fully offline).
// Usage: node tests/e2e/browser.mjs [M2 M3 M4 M5]   (default: all gates)
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gateM7 } from './gates/m7.mjs';
import { gateM8 } from './gates/m8.mjs';
import { gateM9 } from './gates/m9.mjs';
import { gateM10 } from './gates/m10.mjs';
import { gateM11 } from './gates/m11.mjs';
import { gateM12 } from './gates/m12.mjs';
import { gateM13 } from './gates/m13.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = path.join(root, 'dist/index.html');
const SHOTS = path.join(root, 'qa/screenshots');
mkdirSync(SHOTS, { recursive: true });
const URL_ = pathToFileURL(DIST).href;
const gates = process.argv.slice(2).length ? process.argv.slice(2) : ['M2', 'M3', 'M4', 'M5', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12', 'M13'];

const CHROME = process.env.CIM_CHROME || path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const SHORT_TMP = path.join(os.homedir(), '.cache/cimpw');
mkdirSync(SHORT_TMP, { recursive: true });

const results = [];
let failed = 0;
function check(gate, name, ok, detail = '') {
  results.push({ gate, name, ok: !!ok, detail: String(detail).slice(0, 400) });
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'} [${gate}] ${name}${detail ? ' — ' + String(detail).slice(0, 200) : ''}`);
}

const browser = await chromium.launch({ executablePath: CHROME, env: { ...process.env, TMPDIR: SHORT_TMP }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

async function open({ viewport = { width: 1440, height: 900 }, noWebGL = false, reducedMotion = 'no-preference', hash = '', isMobile = false } = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion, isMobile, hasTouch: isMobile, deviceScaleFactor: isMobile ? 2 : 1 });
  const external = [], errors = [];
  await ctx.route('**/*', (route) => {
    const u = route.request().url();
    if (u.startsWith('file:') || u.startsWith('data:') || u.startsWith('blob:')) return route.continue();
    external.push(u); return route.abort();
  });
  if (noWebGL) {
    await ctx.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (/webgl/i.test(type)) return null;
        return orig.call(this, type, ...rest);
      };
    });
  }
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await page.goto(URL_ + hash);
  await page.waitForFunction(() => window.__CIM && window.__CIM.scene(), null, { timeout: 20000 });
  await page.waitForTimeout(600);
  return { ctx, page, external, errors };
}
const dbg = (page, id) => page.evaluate((i) => window.__CIM.debug(i), id);
const shot = async (page, name) => { const p = path.join(SHOTS, name); await page.screenshot({ path: p }); return p; };

// ------------------------------------------------------------------ M2 · Earth
async function gateM2() {
  const G = 'M2';
  const { ctx, page, external, errors } = await open();
  check(G, 'page boots with WebGL', await page.evaluate(() => window.__CIM.webgl()));
  const f0 = await page.evaluate(() => window.__CIM.frames());
  await page.waitForTimeout(500);
  check(G, 'render loop advances', (await page.evaluate(() => window.__CIM.frames())) > f0);
  let d = await dbg(page, 'earth');
  check(G, 'default year is latest complete year (2025)', d.year === 2025, d.year);
  check(G, 'globe mesh built', d.hasGlobe);
  const fp2025 = d.fingerprint;
  await page.locator('#story').focus();
  await page.keyboard.press('ArrowLeft');
  d = await dbg(page, 'earth');
  check(G, 'ArrowLeft moves to previous snapshot (2024)', d.year === 2024, d.year);
  check(G, 'texture changes with year', d.fingerprint !== fp2025, `${fp2025} -> ${d.fingerprint}`);
  await page.locator('#e-slider').fill('0');
  d = await dbg(page, 'earth');
  const vt = await page.locator('#e-slider').getAttribute('aria-valuetext');
  check(G, 'slider to 0 selects 1880 and sets aria-valuetext', d.year === 1880 && /1880/.test(vt), vt);
  check(G, 'year box shows 1880', (await page.locator('#e-year').textContent()) === '1880');
  const legend = await page.locator('.legend').textContent();
  check(G, 'legend shows scale, baseline and no-data key', /1951–1980/.test(legend) && /no data/.test(legend) && /K/.test(legend), legend);
  check(G, 'measured-data tag visible', await page.locator('.controlbar .tag.data').isVisible());
  // projection: look straight at Leipzig, click the centre, the probe must report ~51N 12E and the same value as the data
  await page.locator('#e-slider').fill(String(d.years.length - 1));
  await page.evaluate(() => window.__CIM.debug('earth') && window.__CIM_lookAt(12.37, 51.34));
  await page.waitForTimeout(400);
  const pt = await page.evaluate(() => window.__CIM_screenOf(12.37, 51.34));
  await page.mouse.click(pt.x, pt.y);
  await page.waitForTimeout(200);
  const probe = await page.locator('#e-probe').textContent();
  d = await dbg(page, 'earth');
  const expected = (d.leipzig >= 0 ? '+' : '−') + Math.abs(d.leipzig).toFixed(2);
  check(G, 'projection: centre click on Leipzig view reads 51°N 12°E', /5[01]°N 1[23]°E/.test(probe), probe);
  check(G, 'projection: probe value equals data cell value', probe.includes(expected), `${probe} vs ${expected}`);
  await shot(page, 'm2-globe-europe.png');
  // independent value check from the raw payload (Node-side decode)
  const data = JSON.parse(readFileSync(path.join(root, 'src/generated/climate_data.json'), 'utf8'));
  const buf = Buffer.from(data.frames['2025'], 'base64');
  const row = Math.floor((90 - 51.34) / 2), col = Math.floor((12.37 + 180) / 2);
  const raw = buf.readInt16LE((row * 180 + col) * 2) / 100;
  check(G, 'Leipzig 2025 value matches Node decode of payload', Math.abs(raw - d.leipzig) < 1e-6, `${raw} vs ${d.leipzig}`);
  await page.evaluate(() => window.__CIM_lookAt(-30, 25));
  await page.waitForTimeout(300);
  await shot(page, 'm2-desktop-2025.png');
  // text view
  await page.keyboard.press('t');
  const rows = await page.locator('#stage-text table.data').first().locator('tbody tr').count();
  check(G, 'text view lists every snapshot', rows === d.years.length, rows);
  const txt = await page.locator('#stage-text').textContent();
  check(G, 'text view has plain-language description and NASA column', /warmer than the 1951–1980 average/.test(txt) && /NASA/.test(txt));
  await shot(page, 'm2-text-view.png');
  await page.keyboard.press('t');
  check(G, 'no external network requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  // no WebGL
  const nw = await open({ noWebGL: true });
  check(G, 'no-WebGL: app reports fallback', !(await nw.page.evaluate(() => window.__CIM.webgl())));
  check(G, 'no-WebGL: 2D map shown with notice', (await nw.page.locator('#stage-2d canvas').isVisible()) && (await nw.page.locator('#notice').isVisible()));
  const a = await dbg(nw.page, 'earth');
  await nw.page.keyboard.press('Home');
  const b = await dbg(nw.page, 'earth');
  check(G, 'no-WebGL: year control still works', a.year === 2025 && b.year === 1880 && a.fingerprint !== b.fingerprint);
  await nw.page.keyboard.press('End');
  await shot(nw.page, 'm2-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  // mobile
  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  const overflow = await mo.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(G, 'mobile: no horizontal overflow', overflow <= 0, overflow);
  check(G, 'mobile: slider visible', await mo.page.locator('#e-slider').isVisible());
  await shot(mo.page, 'm2-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}

// ------------------------------------------------------------------ M3 · Energy balance
async function gateM3() {
  const G = 'M3';
  const { ctx, page, external, errors } = await open();
  await page.locator('#story').focus();
  await page.keyboard.press('2');
  check(G, 'key 2 opens energy scene', (await page.evaluate(() => window.__CIM.scene())) === 'energy');
  check(G, 'chapter nav marks energy as current', (await page.locator('#tab-energy').getAttribute('aria-current')) === 'true');
  await page.evaluate(() => window.__CIM.api('energy').pause());
  let d = await dbg(page, 'energy');
  check(G, 'zero: 280 ppm, no aerosol → F = 0, ΔR = 0, ΔT = 0', d.F === 0 && d.R === 0 && d.T === 0 && d.Teq === 0, JSON.stringify(d));
  check(G, 'zero: outgoing = absorbed 238 W m⁻²', Math.abs(d.olr - 238) < 1e-9, d.olr);
  // geometry
  await page.locator('#g-spread').fill('0');
  const disc = await page.locator('#g-spreadv').textContent();
  await page.locator('#g-spread').fill('100');
  const sphere = await page.locator('#g-spreadv').textContent();
  d = await dbg(page, 'energy');
  check(G, 'geometry: disc 1360 → sphere 340 W m⁻² (4:1)', /1360/.test(disc) && /340/.test(sphere), `${disc} | ${sphere}`);
  check(G, 'geometry: 3D skin morph reaches sphere', d.morph === 1, d.morph);
  await page.waitForTimeout(300);
  await shot(page, 'm3-sphere-340.png');
  await page.locator('#g-spread').fill('0');
  // doubling
  await page.getByRole('button', { name: 'Double 560' }).click();
  d = await dbg(page, 'energy');
  check(G, 'doubling: F = 5.35 ln 2 = 3.71 W m⁻²', Math.abs(d.F - 5.35 * Math.log(2)) < 1e-9 && /\+3\.71/.test(await page.locator('#g-chips').textContent()), d.F);
  check(G, 'doubling: imbalance positive at t=0 (planet gains energy)', d.R > 3.7 && d.T === 0);
  const tau = await page.evaluate(() => 1025 * 3990 * 100 / 1.25 / (365.25 * 86400));
  await page.evaluate((t) => window.__CIM.api('energy').advance(t), tau);
  d = await dbg(page, 'energy');
  check(G, 'transient: after one τ, ΔT ≈ 63 % of equilibrium and below it', Math.abs(d.T / d.Teq - (1 - Math.exp(-1))) < 0.01 && d.T < d.Teq, `${d.T.toFixed(3)} / ${d.Teq.toFixed(3)}`);
  await page.waitForTimeout(300);
  await shot(page, 'm3-doubled-transient.png');
  await page.evaluate(() => window.__CIM.api('energy').advance(200));
  d = await dbg(page, 'energy');
  check(G, 'equilibrium: ΔR → 0 and ΔT → −F/λ ≈ 2.97 K', Math.abs(d.R) < 0.01 && Math.abs(d.T - 2.966) < 0.01, `R=${d.R} T=${d.T}`);
  // restoration
  await page.getByRole('button', { name: 'Pre-industrial 280' }).click();
  d = await dbg(page, 'energy');
  check(G, 'restoration: back to 280 → planet loses energy (ΔR < 0)', d.R < -3.5, d.R);
  await page.evaluate(() => window.__CIM.api('energy').advance(200));
  d = await dbg(page, 'energy');
  check(G, 'restoration: ΔT returns to 0', Math.abs(d.T) < 0.01, d.T);
  // sign
  await page.locator('#g-co2').fill('200');
  d = await dbg(page, 'energy');
  check(G, 'sign: less CO₂ than 280 → negative forcing and cooling', d.F < 0 && d.Teq < 0, d.F);
  await page.locator('#g-co2').fill('280');
  await page.locator('#g-aer').fill('-1');
  d = await dbg(page, 'energy');
  check(G, 'sign: aerosol −1 W m⁻² alone → F = −1, cooling', Math.abs(d.F + 1) < 1e-9 && d.Teq < 0, d.F);
  await page.locator('#g-co2').fill('420');
  d = await dbg(page, 'energy');
  check(G, 'aerosol offsets part of CO₂ forcing', Math.abs(d.F - (5.35 * Math.log(420 / 280) - 1)) < 1e-9, d.F);
  const panel = await page.locator('#story').textContent();
  check(G, 'assumptions and units shown', /λ = −1\.25|λ = -1\.25/.test(panel) && /W m⁻²/.test(panel) && /assumption/.test(panel) && /illustrative/.test(panel) && /5\.35/.test(panel) && /100 m/.test(panel));
  check(G, 'model/illustrative tags visible', (await page.locator('.controlbar .tag.model').isVisible()) && (await page.locator('.controlbar .tag.illus').isVisible()));
  await page.keyboard.press('r');
  d = await dbg(page, 'energy');
  check(G, 'reset returns to balanced 280 ppm', d.co2 === 280 && d.aerosol === 0 && d.T === 0);
  await page.locator('#story').focus();
  await page.getByRole('button', { name: 'Double 560' }).click();
  await page.waitForTimeout(2500); // model time runs live
  d = await dbg(page, 'energy');
  check(G, 'live model time advances when playing', d.since > 5 && d.T > 0, d.since);
  await shot(page, 'm3-live.png');
  await page.keyboard.press('t');
  const tv = await page.locator('#stage-text').textContent();
  check(G, 'text view gives table with units', /W m⁻²/.test(tv) && /Equilibrium/.test(tv));
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true, hash: '#energy' });
  await nw.page.getByRole('button', { name: 'Double 560' }).click();
  await nw.page.waitForTimeout(1200);
  const svg = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: SVG diagram with live numbers', /gain/.test(svg) && /absorbs 238/.test(svg), svg);
  await shot(nw.page, 'm3-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hash: '#energy' });
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await mo.page.getByRole('button', { name: 'Double 560' }).click();
  await mo.page.waitForTimeout(1500);
  await mo.page.evaluate(() => window.scrollTo(0, 0));
  await mo.page.waitForTimeout(200);
  await shot(mo.page, 'm3-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}

// ------------------------------------------------------------------ M4 · Ekman
async function gateM4() {
  const G = 'M4';
  const { ctx, page, external, errors } = await open();
  await page.locator('#story').focus();
  await page.keyboard.press('3');
  check(G, 'key 3 opens ocean scene', (await page.evaluate(() => window.__CIM.scene())) === 'ocean');
  let d = await dbg(page, 'ocean');
  check(G, 'default 45°N, wind toward E: net transport 90° right', d.valid && Math.abs(d.transportRel + 90) < 1e-6, d.transportRel);
  check(G, 'surface current 45° right (idealised)', Math.abs(d.surfaceRel + 45) < 1e-6, d.surfaceRel);
  check(G, 'transport magnitude = τ/(ρ f)', Math.abs(d.Mmag - d.tau / (1025 * 2 * 7.2921e-5 * Math.sin(Math.PI / 4))) < 1e-9, d.Mmag);
  check(G, 'readout says 90° right → S', /90° right → S/.test(await page.locator('#o-chips').textContent()));
  const D = d.D, s0 = d.levels[0].speed, l3 = d.levels.find((l) => l.z === 30);
  check(G, 'depth decay: speed(30 m) = speed(0)·exp(−30/D)', Math.abs(l3.speed / s0 - Math.exp(-30 / D)) < 1e-9, `${(l3.speed / s0).toFixed(4)} vs ${Math.exp(-30 / D).toFixed(4)}`);
  check(G, 'depth decay: speeds monotonically decrease', d.levels.every((l, i) => i === 0 || l.speed < d.levels[i - 1].speed));
  check(G, '3D current arrows shrink with depth', d.arrowLens.every((L, i) => i === 0 || L <= d.arrowLens[i - 1] + 1e-12) && d.arrowLens[0] > d.arrowLens.at(-1), d.arrowLens.map((x) => x.toFixed(2)).join(','));
  check(G, 'arrows rotate with depth (right-turning in NH)', d.levels[5].rel < d.levels[1].rel, `${d.levels[1].rel.toFixed(1)} → ${d.levels[5].rel.toFixed(1)}`);
  await page.waitForTimeout(400);
  await shot(page, 'm4-45N.png');
  const mN = d.Mmag;
  await page.getByRole('button', { name: '45°S' }).click();
  d = await dbg(page, 'ocean');
  check(G, 'hemisphere reversal: 45°S transport 90° left, same magnitude', Math.abs(d.transportRel - 90) < 1e-6 && Math.abs(d.Mmag - mN) < 1e-12, d.transportRel);
  check(G, 'hemisphere reversal: surface current 45° left', Math.abs(d.surfaceRel - 45) < 1e-6);
  await page.waitForTimeout(300);
  await shot(page, 'm4-45S.png');
  await page.getByRole('button', { name: '45°N' }).click();
  await page.locator('#o-dir').fill('0');
  d = await dbg(page, 'ocean');
  check(G, 'wind toward N at 45°N → transport toward E', Math.abs(d.M.y) < 1e-12 && d.M.x > 0, JSON.stringify(d.M));
  await page.getByRole('button', { name: 'Calm' }).click();
  d = await dbg(page, 'ocean');
  check(G, 'zero stress: no transport, no currents, no arrows', d.Mmag === 0 && d.levels.every((l) => l.speed === 0) && d.arrowLens.every((x) => x === 0) && d.transportLen === 0);
  await page.locator('#o-speed').fill('15');
  await page.getByRole('button', { name: 'Equator' }).click();
  d = await dbg(page, 'ocean');
  check(G, 'equator excluded: transport undefined and flagged', !d.valid && d.Mmag === null && /undefined/.test(await page.locator('#o-chips').textContent()));
  check(G, 'equator: warning label visible in 3D', await page.locator('.label3d', { hasText: 'Equator: f ≈ 0' }).isVisible());
  await page.waitForTimeout(300);
  await shot(page, 'm4-equator.png');
  await page.locator('#o-lat').fill('5');
  d = await dbg(page, 'ocean');
  check(G, 'boundary |φ| = 5° is valid', d.valid);
  const panel = await page.locator('#story').textContent();
  check(G, 'assumptions shown (A_z, C_D, idealised 45°, exclusions)', /A_z = 0\.05/.test(panel) && /C_D/.test(panel) && /idealised/.test(panel) && /Excluded/.test(panel) && /m² s⁻¹/.test(panel));
  await page.keyboard.press('r');
  d = await dbg(page, 'ocean');
  check(G, 'reset to 45°N, 10 m/s, east', d.lat === 45 && d.speed === 10 && d.dir === 90);
  await page.keyboard.press('t');
  check(G, 'text view lists 15 depth levels', (await page.locator('#stage-text table.data tbody tr').count()) === 15);
  await page.keyboard.press('t');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  await ctx.close();

  const nw = await open({ noWebGL: true, hash: '#ocean' });
  const lab = await nw.page.locator('#stage-2d svg').getAttribute('aria-label');
  check(G, 'no-WebGL: top-view SVG with transport direction', /net transport points S/.test(lab), lab);
  await shot(nw.page, 'm4-no-webgl.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hash: '#ocean' });
  check(G, 'mobile: no horizontal overflow', (await mo.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await shot(mo.page, 'm4-mobile.png');
  check(G, 'mobile: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();
}

// ------------------------------------------------------------------ M5 · integration (learning layer, a11y, bundle) — story layout since M7
async function gateM5() {
  const G = 'M5';
  const { ctx, page, external, errors } = await open({ viewport: { width: 1366, height: 768 } });
  const warnings = [];
  page.on('console', (m) => { if (m.type() === 'warning') warnings.push(m.text()); });
  for (const [key, id] of [['1', 'earth'], ['2', 'energy'], ['3', 'ocean']]) {
    await page.locator('#story').focus();
    await page.keyboard.press(key);
    check(G, `laptop: scene ${id} active`, (await page.evaluate(() => window.__CIM.scene())) === id);
    const h2 = await page.locator(`#ch-${id}-title`).textContent();
    check(G, `${id}: chapter headline asks instead of giving away the prediction`, h2.trim().endsWith('?'), h2);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(G, `laptop ${id}: no horizontal overflow`, ov <= 0, ov);
    const choices = page.locator(`#ch-${id} [data-opt]`);
    check(G, `${id}: prediction offered (≥ 3 options)`, (await choices.count()) >= 3);
    const answerBeat = { earth: 'arctic', energy: 'delay', ocean: 'transport' }[id];
    const order = await page.evaluate(([sid, ab]) => { const bs = [...document.querySelectorAll(`.beat[data-scene="${sid}"]`)].map((b) => b.dataset.beat); return { p: bs.indexOf('_predict'), a: bs.indexOf(ab) }; }, [id, answerBeat]);
    check(G, `${id}: prediction comes before the beat that gives the answer (${answerBeat})`, order.p > 0 && order.p < order.a, JSON.stringify(order));
    await choices.nth(0).click();
    const fb1 = await page.locator(`#ch-${id} .feedback`).textContent();
    check(G, `${id}: feedback appears after predicting`, fb1.length > 20, fb1.slice(0, 60));
    await page.evaluate((sid) => window.__CIM.goBeat(sid, '_free'), id);
    await page.locator(`#ch-${id} .d-exam > summary`).click();
    const reveal = page.locator(`#ch-${id} [data-reveal]`).first();
    await reveal.click();
    check(G, `${id}: oral prompt model answer revealable (aria-expanded)`, (await reveal.getAttribute('aria-expanded')) === 'true' && await page.locator(`#${id}-ans-0`).isVisible());
    const timerBtn = page.locator(`#ch-${id} [data-timer]`).first();
    await timerBtn.click();
    await page.waitForTimeout(1300);
    const left = await page.locator(`#ch-${id} [data-left]`).first().textContent();
    check(G, `${id}: oral timer counts down`, /^(2[0-9])s$/.test(left), left);
    await timerBtn.click();
    await page.evaluate((sid) => window.__CIM.goBeat(sid, '_predict'), id);
    await page.waitForTimeout(400);
    await shot(page, `m5-laptop-${id}.png`);
  }
  check(G, 'model descriptions of 3D assets present', (await page.locator('#foot li').count()) >= 3);
  await page.keyboard.press('1');
  check(G, 'prediction answer persists after switching chapters', (await page.locator('#ch-earth [data-opt][aria-pressed="true"]').count()) === 1);
  await page.keyboard.press('3');
  await page.getByRole('button', { name: /South, 90°/ }).click();
  check(G, 'correct prediction gets positive feedback', await page.locator('#ch-ocean .feedback.good').isVisible());
  await page.keyboard.press('1');
  await page.locator('#story').focus();
  await page.keyboard.press('Home');
  await page.locator('#btn-reset').click();
  check(G, 'reset (earth) returns to 2025', (await dbg(page, 'earth')).year === 2025);
  await page.keyboard.press('3');
  await page.getByRole('button', { name: '45°S' }).click();
  await page.locator('#btn-reset').click();
  check(G, 'reset (ocean) returns to 45°N', (await dbg(page, 'ocean')).lat === 45);
  await page.keyboard.press('?');
  check(G, 'keyboard: ? opens help dialog', await page.locator('#help').isVisible());
  await page.keyboard.press('Escape');
  check(G, 'keyboard: Escape closes help', !(await page.locator('#help').isVisible()));
  await page.keyboard.press('2');
  await page.locator('body').evaluate(() => document.activeElement.blur());
  let reached = false, ring = 'none';
  for (let i = 0; i < 120 && !reached; i++) {
    await page.keyboard.press('Tab');
    const fid = await page.evaluate(() => document.activeElement?.id);
    if (fid === 'g-co2') { reached = true; ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle); }
  }
  check(G, 'keyboard: Tab reaches the CO₂ slider', reached);
  check(G, 'keyboard: focus ring visible', ring !== 'none', ring);
  const co2Before = (await dbg(page, 'energy')).co2;
  await page.keyboard.press('ArrowRight');
  check(G, 'keyboard: arrow on slider changes CO₂', (await dbg(page, 'energy')).co2 === co2Before + 10, co2Before);
  await page.locator('#story').focus();
  await page.keyboard.press('m');
  check(G, 'M toggles reduced motion', await page.evaluate(() => window.__CIM.reduced() && document.body.classList.contains('reduced')));
  await page.keyboard.press('m');
  const audit = await page.evaluate(() => {
    const issues = [];
    document.querySelectorAll('button').forEach((b) => { const n = (b.getAttribute('aria-label') || b.textContent || '').trim(); if (!n && b.offsetParent) issues.push('button without name: ' + b.outerHTML.slice(0, 60)); });
    document.querySelectorAll('input').forEach((i) => { const ok = i.labels?.length || i.getAttribute('aria-label') || i.getAttribute('aria-labelledby') || i.closest('label'); if (!ok) issues.push('input without label: ' + i.id); });
    if (!document.documentElement.lang) issues.push('no lang');
    const c = document.querySelector('#stage-3d canvas'); if (c && !c.getAttribute('aria-label')) issues.push('canvas without aria-label');
    if (!document.querySelector('[aria-live]')) issues.push('no live region');
    if (document.querySelectorAll('h1').length !== 1) issues.push('h1 count ' + document.querySelectorAll('h1').length);
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); const dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) issues.push('duplicate ids ' + dup.slice(0, 5).join(','));
    return issues;
  });
  check(G, 'a11y audit: names, labels, lang, canvas label, live region, single h1, unique ids', audit.length === 0, audit.join('; '));
  const f0 = await page.evaluate(() => window.__CIM.frames());
  await page.waitForTimeout(2000);
  const fps = ((await page.evaluate(() => window.__CIM.frames())) - f0) / 2;
  check(G, `render rate (SwiftShader software GL) ${fps.toFixed(0)} fps ≥ 5`, fps >= 5, fps);
  check(G, 'offline: zero network requests during full session', external.length === 0, external.join(', '));
  check(G, 'console: zero errors during full session', errors.length === 0, errors.join(' | '));
  check(G, `console warnings recorded (${warnings.length})`, true, warnings.slice(0, 3).join(' | '));
  await ctx.close();

  const rm = await open({ reducedMotion: 'reduce' });
  check(G, 'reduced motion: OS preference honoured', await rm.page.evaluate(() => window.__CIM.reduced()));
  await rm.page.waitForTimeout(300);
  check(G, 'reduced motion: globe auto-rotation off', (await dbg(rm.page, 'earth')).autoRotate === false);
  await rm.page.keyboard.press('2');
  await rm.page.waitForTimeout(200);
  const p1 = (await dbg(rm.page, 'energy')).photon0; await rm.page.waitForTimeout(500); const p2 = (await dbg(rm.page, 'energy')).photon0;
  check(G, 'reduced motion: photon animation frozen', p1 === p2, `${p1} ${p2}`);
  await rm.page.keyboard.press('3');
  await rm.page.waitForTimeout(200);
  const w1 = (await dbg(rm.page, 'ocean')).wave0; await rm.page.waitForTimeout(500); const w2 = (await dbg(rm.page, 'ocean')).wave0;
  check(G, 'reduced motion: sea-surface waves frozen', w1 === w2, `${w1} ${w2}`);
  check(G, 'reduced motion: no errors', rm.errors.length === 0, rm.errors.join(' | '));
  await rm.ctx.close();
  const nm = await open({ hash: '#energy' });
  const q1 = (await dbg(nm.page, 'energy')).photon0; await nm.page.waitForTimeout(500); const q2 = (await dbg(nm.page, 'energy')).photon0;
  check(G, 'control: photons move when motion allowed', q1 !== q2, `${q1} ${q2}`);
  await nm.ctx.close();

  const nw = await open({ noWebGL: true });
  for (const k of ['1', '2', '3']) {
    await nw.page.keyboard.press(k);
    await nw.page.waitForTimeout(300);
    check(G, `no-WebGL: chapter ${k} shows 2D fallback`, await nw.page.locator('#stage-2d > *').first().isVisible());
  }
  check(G, 'no-WebGL: zero errors across chapters', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  for (const id of ['earth', 'energy', 'ocean']) {
    await mo.page.evaluate((x) => window.__CIM.goBeat(x, '_predict'), id);
    await mo.page.waitForTimeout(500);
    const ov = await mo.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(G, `mobile ${id}: no horizontal overflow`, ov <= 0, ov);
    await mo.page.screenshot({ path: path.join(SHOTS, `m5-mobile-${id}.png`) });
  }
  check(G, 'mobile: zero errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();

  const html = readFileSync(DIST, 'utf8');
  const size = statSync(DIST).size;
  check(G, `bundle: single file ${(size / 1024 / 1024).toFixed(2)} MB ≤ 3 MB`, size <= 3 * 1024 * 1024, size);
  check(G, 'bundle: no external script/style/img/fetch references', !/<script[^>]+src=|<link[^>]+href=|<img[^>]+src="http|fetch\(\s*["']http|new Worker\(/i.test(html));
  check(G, 'bundle: CSP forbids network connections', /connect-src 'none'/.test(html) && /default-src 'none'/.test(html));
  check(G, 'bundle: Three.js embedded', /REVISION="187"|"187"/.test(html) || html.includes('three.module'), '');
}

const H = { open, check, dbg, shot, SHOTS, DIST, root };
const GATES = { M2: gateM2, M3: gateM3, M4: gateM4, M5: gateM5, M7: () => gateM7(H), M8: () => gateM8(H), M9: () => gateM9(H), M10: () => gateM10(H), M11: () => gateM11(H), M12: () => gateM12(H), M13: () => gateM13(H) };
for (const g of gates) {
  if (!GATES[g]) { console.log(`skip ${g} (not implemented yet)`); continue; }
  try { await GATES[g](); } catch (e) { check(g, 'gate ran without exception', false, e.stack || e.message); }
}
await browser.close();
const out = { when: new Date().toISOString(), dist_bytes: existsSync(DIST) ? statSync(DIST).size : null, chromium: CHROME, gates, passed: results.filter((r) => r.ok).length, failed, results };
writeFileSync(path.join(root, process.env.CIM_E2E_OUT || `qa/e2e-${gates.join('-')}.json`), JSON.stringify(out, null, 1));
console.log(`\n${out.passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
