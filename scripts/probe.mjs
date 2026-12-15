// node scripts/probe.mjs "<js expression>" [w h] [hash]
import { chromium } from 'playwright';
import os from 'node:os';
import path from 'node:path';
const [expr, w = '1440', h = '900', hash = ''] = process.argv.slice(2);
const CHROME = path.join(os.homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome');
const browser = await chromium.launch({ executablePath: CHROME, env: { ...process.env, TMPDIR: path.join(os.homedir(), '.cache/cimpw') }, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: +w, height: +h } });
if (process.env.NOWEBGL) await ctx.addInitScript(() => { const o = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...r) { return /webgl/i.test(t) ? null : o.call(this, t, ...r); }; });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('file://' + path.join(process.cwd(), 'dist/index.html') + hash);
await page.waitForFunction(() => window.__CIM && window.__CIM.scene(), null, { timeout: 20000 });
await page.waitForTimeout(500);
console.log(JSON.stringify(await page.evaluate(expr), null, 1));
await browser.close();
