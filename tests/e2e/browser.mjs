// Browser QA harness for dist/index.html (Playwright + cached Chromium, fully offline).
// Usage: node tests/e2e/browser.mjs [M2 M3 M4 M5]   (default: all gates)
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const DIST = path.join(root, 'dist/index.html');
const SHOTS = path.join(root, 'qa/screenshots');
mkdirSync(SHOTS, { recursive: true });
const URL_ = pathToFileURL(DIST).href;
const gates = process.argv.slice(2).length ? process.argv.slice(2) : ['M2', 'M3', 'M4', 'M5'];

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
  await page.locator('#panel').focus();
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

const GATES = { M2: gateM2 };
for (const g of gates) {
  if (!GATES[g]) { console.log(`skip ${g} (not implemented yet)`); continue; }
  try { await GATES[g](); } catch (e) { check(g, 'gate ran without exception', false, e.stack || e.message); }
}
await browser.close();
const out = { when: new Date().toISOString(), dist_bytes: existsSync(DIST) ? statSync(DIST).size : null, chromium: CHROME, gates, passed: results.filter((r) => r.ok).length, failed, results };
writeFileSync(path.join(root, `qa/e2e-${gates.join('-')}.json`), JSON.stringify(out, null, 1));
console.log(`\n${out.passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
