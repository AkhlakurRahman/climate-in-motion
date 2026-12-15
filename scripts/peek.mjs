// Quick visual probe: node peek.mjs <out-prefix> [w h] [scene beat]...
import { chromium } from 'playwright';
import os from 'node:os';
import path from 'node:path';
const root = process.cwd();
const [prefix, w = '1440', h = '900', ...pairs] = process.argv.slice(2);
const CHROME = path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({ executablePath: CHROME, env: { ...process.env, TMPDIR: path.join(os.homedir(), '.cache/cimpw') }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
await page.goto('file://' + path.join(root, 'dist/index.html'));
await page.waitForFunction(() => window.__CIM && window.__CIM.scene(), null, { timeout: 20000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${prefix}-0.png` });
for (let i = 0; i < pairs.length; i += 2) {
  await page.evaluate(([s, b]) => window.__CIM.goBeat(s, b), [pairs[i], pairs[i + 1]]);
  await page.waitForTimeout(2200);
  await page.screenshot({ path: `${prefix}-${pairs[i]}-${pairs[i + 1]}.png` });
  console.log(pairs[i], pairs[i + 1], JSON.stringify(await page.evaluate(() => ({ b: window.__CIM.beat(), c: window.__CIM.chain() }))));
}
console.log('errors:', errs.join(' | ') || 'none');
await browser.close();
