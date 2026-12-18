// M12 · Integration + polish: chapter order, tabs and keys 1–7, fallback notice placement,
// mobile dock/chain fit, landing, a11y across all chapters.
import { CHAPTERS } from '../../../src/story/chapters.js';
export const ORDER = ['earth', 'energy', 'ocean', 'density', 'stommel', 'seaice', 'icesheet'];

// Leaf-level overlap between two element sets (rects intersect by more than 1 px).
const overlaps = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

export async function gateM12({ open, check, shot }) {
  const G = 'M12';

  // ---- 1. chapter order, tabs, keys
  const { ctx, page, external, errors } = await open();
  check(G, 'scenes registered in story order Earth → Energy → Ocean → Density → Stommel → Sea ice → Ice sheet',
    JSON.stringify(await page.evaluate(() => window.__CIM.scenes())) === JSON.stringify(ORDER), JSON.stringify(await page.evaluate(() => window.__CIM.scenes())));
  const domOrder = await page.evaluate(() => [...document.querySelectorAll('#chapters > .chapter')].map((c) => c.dataset.scene));
  check(G, 'chapters appear in the scroll in the same order', JSON.stringify(domOrder) === JSON.stringify(ORDER), JSON.stringify(domOrder));
  const tabs = await page.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map((t) => [t.dataset.id, t.querySelector('.num').textContent.trim()]));
  check(G, 'tabs numbered 1–7 in story order', JSON.stringify(tabs) === JSON.stringify(ORDER.map((id, i) => [id, String(i + 1)])), JSON.stringify(tabs));
  for (let i = 0; i < ORDER.length; i++) {
    await page.locator('#story').focus();
    await page.keyboard.press(String(i + 1));
    await page.waitForTimeout(150);
    const s = await page.evaluate(() => window.__CIM.scene());
    const cur = await page.locator(`#tab-${ORDER[i]}`).getAttribute('aria-current');
    check(G, `key ${i + 1} opens ${ORDER[i]} and marks its tab current`, s === ORDER[i] && cur === 'true', `${s} ${cur}`);
  }
  await page.locator('#story').focus();
  await page.keyboard.press('8');
  check(G, 'key 8 (no chapter) leaves the current chapter', (await page.evaluate(() => window.__CIM.scene())) === 'icesheet');
  check(G, 'no external requests', external.length === 0, external.join(', '));
  check(G, 'no console errors', errors.length === 0, errors.join(' | '));
  for (const w of [1440, 1280, 1024]) {
    await page.setViewportSize({ width: w, height: 800 });
    await page.waitForTimeout(200);
    const bad = await page.evaluate(() => {
      const out = [];
      const els = [...document.querySelectorAll('.topbar .tools button, .topbar .tab, .topbar .brand')].filter((e) => e.getBoundingClientRect().width > 0);
      for (const e of els) {
        const r = e.getBoundingClientRect();
        const lh = parseFloat(getComputedStyle(e).fontSize) * 1.9;
        if (r.height > Math.max(lh, 34)) out.push(`${(e.id || e.textContent.trim()).slice(0, 18)} wraps (${r.height.toFixed(0)} px)`);
        if (r.right > innerWidth + 0.5) out.push(`${(e.id || e.textContent.trim()).slice(0, 18)} off-screen`);
      }
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${els[i].textContent.trim().slice(0, 12)} × ${els[j].textContent.trim().slice(0, 12)}`);
      }
      return out;
    });
    check(G, `top bar at ${w} px: tabs and tool buttons on one line, no overlap`, bad.length === 0, bad.join('; '));
    await page.screenshot({ path: `qa/screenshots/m12-topbar-${w}.png`, clip: { x: 0, y: 0, width: w, height: 120 } });
  }
  await ctx.close();

  // ---- 1b. tabs keep an accessible chapter name when their visible label is hidden (phone)
  const ph = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  const names = await ph.page.evaluate(() => [...document.querySelectorAll('#tabs .tab')].map((t) => (t.getAttribute('aria-label') || t.innerText).trim()));
  check(G, 'phone: every tab has a chapter name, not just a number', names.length === 7 && names.every((n) => /[A-Za-z]{3}/.test(n)), JSON.stringify(names));
  const tools = await ph.page.evaluate(() => [...document.querySelectorAll('.topbar .tools button')].map((t) => (t.getAttribute('aria-label') || t.innerText).trim()));
  check(G, 'phone: every tool button has a spoken name (aria-label or visible text)', tools.length === 4 && tools.every((n) => /[A-Za-z]{3}/.test(n)), JSON.stringify(tools));
  await ph.page.evaluate(() => window.scrollTo(0, 0));
  await ph.page.waitForTimeout(200);
  await ph.page.screenshot({ path: 'qa/screenshots/m12-landing-mobile.png', fullPage: false });
  await ph.ctx.close();

  // ---- 2. no-WebGL notice must not cover the plot, chain, dock or story card (desktop, every chapter)
  const nw = await open({ noWebGL: true });
  for (const id of ORDER) {
    await nw.page.evaluate((x) => window.__CIM.goBeat(x, '_open'), id);
    await nw.page.waitForTimeout(250);
    const c = await nw.page.evaluate(() => {
      const vis = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
      const n = document.querySelector('#notice');
      if (!vis(n)) return ['notice not visible'];
      const r = n.getBoundingClientRect();
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      return ['#plot', '#chain', '#controlbar', '.beat.active .card', '.topbar'].map((s) => [s, document.querySelector(s)]).filter(([, e]) => vis(e) && hit(r, e.getBoundingClientRect())).map(([s]) => s);
    });
    check(G, `no-WebGL ${id}: fallback notice visible and clear of plot, chain, dock, card`, c.length === 0, c.join(', '));
    const d2 = await nw.page.evaluate(() => {
      const vis = (el) => el && !el.hidden && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 0;
      const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
      const fig = document.querySelector('#stage-2d svg, #stage-2d canvas');
      if (!vis(fig)) return ['2D figure not visible'];
      const r = fig.getBoundingClientRect();
      return ['#plot', '#chain', '#controlbar', '#notice'].map((s) => [s, document.querySelector(s)]).filter(([, e]) => vis(e) && hit(r, e.getBoundingClientRect())).map(([s]) => s);
    });
    check(G, `no-WebGL ${id}: 2D figure not covered by plot, chain, dock or notice`, d2.length === 0, d2.join(', '));
  }
  await shot(nw.page, 'm12-no-webgl-icesheet.png');
  check(G, 'no-WebGL: no errors', nw.errors.length === 0, nw.errors.join(' | '));
  await nw.ctx.close();

  // ---- 3. phone (390 × 844): chain fits, dock shows every control, spotlight visible, labels clear
  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  for (const ch of CHAPTERS.filter((c) => ORDER.includes(c.id))) {
    await mo.page.evaluate((x) => window.__CIM.goBeat(x, '_open'), ch.id);
    await mo.page.waitForTimeout(300);
    const chain = await mo.page.evaluate(() => {
      const out = [];
      const nodes = [...document.querySelectorAll('#chain .node')];
      for (const n of nodes) {
        const r = n.getBoundingClientRect();
        if (r.left < -0.5 || r.right > innerWidth + 0.5) out.push(`${n.querySelector('.k').textContent} outside screen`);
        for (const t of n.querySelectorAll('.k, .v')) if (t.scrollWidth > n.clientWidth + 1) out.push(`${n.querySelector('.k').textContent} text overflows node`);
      }
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i].getBoundingClientRect(), b = nodes[j].getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`node ${i} × node ${j}`);
      }
      return out;
    });
    check(G, `phone ${ch.id}: every chain node fully on screen, text inside its node`, chain.length === 0, chain.join('; '));
    if (await mo.page.locator('#controlbar.compact').count()) { await mo.page.locator('#controlbar .more').click(); await mo.page.waitForTimeout(150); } // CIM-03: guided phone dock is compact; check the full set
    const dock = await mo.page.evaluate(() => { const b = document.querySelector('#controlbar'); return { sh: b.scrollHeight, ch: b.clientHeight }; });
    check(G, `phone ${ch.id}: control dock shows all controls without inner scrolling`, dock.sh <= dock.ch + 1, JSON.stringify(dock));
    const clash = await mo.page.evaluate(() => {
      const els = [...new Set([...document.querySelectorAll('#controlbar input[type=range], #controlbar .slider > label, #controlbar .pill-row > button, #controlbar button.choice, #controlbar .play, #controlbar .yearbox, #controlbar .chip, #controlbar .legend')])].filter((e) => e.getBoundingClientRect().width > 0);
      const name = (e) => e.id || e.htmlFor || e.className || e.textContent.trim().slice(0, 16);
      const out = [];
      for (let i = 0; i < els.length; i++) for (let j = i + 1; j < els.length; j++) {
        if (els[i].contains(els[j]) || els[j].contains(els[i])) continue;
        const a = els[i].getBoundingClientRect(), b = els[j].getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${name(els[i])} × ${name(els[j])}`);
      }
      const bar = document.querySelector('#controlbar').getBoundingClientRect();
      const rs = [...document.querySelectorAll('#controlbar input[type=range]')].filter((e) => e.getBoundingClientRect().width > 0).map((e) => [e.id, e.getBoundingClientRect()]);
      for (const [ia, a] of rs) for (const [ib, b] of rs) if (ia < ib && a.top < b.bottom && b.top < a.bottom) { const gap = Math.max(b.left - a.right, a.left - b.right); if (gap < 14) out.push(`${ia} | ${ib} tracks only ${gap.toFixed(0)} px apart`); }
      for (const e of els) { const r = e.getBoundingClientRect(); if (!e.closest('.readouts') && (r.right > bar.right + 0.5 || r.left < bar.left - 0.5)) out.push(`${name(e)} sticks out of the dock`); }
      return out;
    });
    check(G, `phone ${ch.id}: dock controls do not overlap or stick out`, clash.length === 0, clash.join('; '));
    await mo.page.screenshot({ path: `qa/screenshots/m12-mobile-${ch.id}.png` });
    for (const bid of ['_open', ...ch.beats.map((x) => x.id)]) {
      await mo.page.evaluate(([x, y]) => window.__CIM.goBeat(x, y), [ch.id, bid]);
      await mo.page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
      await mo.page.waitForTimeout(250);
      const lc = await mo.page.evaluate(() => {
        const vis = (el) => el && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden' && el.getBoundingClientRect().width > 0;
        const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const bl = ['#chain', '#controlbar'].map((s) => [s, document.querySelector(s).getBoundingClientRect()]);
        const out = [];
        const ls = [...document.querySelectorAll('#stage-3d .label3d')].filter(vis);
        for (const l of ls) for (const [n, r] of bl) if (hit(l.getBoundingClientRect(), r)) out.push(`${l.textContent.trim().slice(0, 22)} × ${n}`);
        for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (hit(ls[i].getBoundingClientRect(), ls[j].getBoundingClientRect())) out.push(`${ls[i].textContent.trim().slice(0, 16)} × ${ls[j].textContent.trim().slice(0, 16)}`);
        return out;
      });
      check(G, `phone ${ch.id}/${bid}: in-world labels clear of chain, dock and each other`, lc.length === 0, lc.join('; '));
    }
    for (const b of ch.beats.filter((x) => x.spot)) {
      await mo.page.evaluate(([x, y]) => window.__CIM.goBeat(x, y), [ch.id, b.id]);
      await mo.page.waitForTimeout(150);
      const inView = await mo.page.evaluate((sid) => {
        const el = document.getElementById(sid), bar = document.querySelector('#controlbar');
        if (!el) return 'missing';
        const r = el.getBoundingClientRect(), q = bar.getBoundingClientRect();
        return r.width > 0 && r.top >= q.top - 1 && r.bottom <= q.bottom + 1 ? 'ok' : `${r.top.toFixed(0)}–${r.bottom.toFixed(0)} vs dock ${q.top.toFixed(0)}–${q.bottom.toFixed(0)}`;
      }, b.spot);
      check(G, `phone ${ch.id}/${b.id}: spotlighted control #${b.spot} visible inside the dock`, inView === 'ok', inView);
    }
  }
  await mo.page.evaluate(() => window.__CIM.goBeat('icesheet', 'balance'));
  await mo.page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 8000 });
  await mo.page.waitForTimeout(400);
  const divide = await mo.page.evaluate(() => window.__CIM.debug('icesheet').divideScreen ?? null);
  check(G, 'phone ice sheet (wide view): ice divide (summit) on screen, not cropped', divide && divide.x > 8 && divide.x < 382 && divide.onStage, JSON.stringify(divide));
  await shot(mo.page, 'm12-mobile-icesheet.png');
  check(G, 'phone: no errors', mo.errors.length === 0, mo.errors.join(' | '));
  await mo.ctx.close();

  // ---- 4. landing, per-chapter a11y, frame rate, reduced motion
  const L = await open({ viewport: { width: 1366, height: 768 } });
  const toc = await L.page.evaluate(() => [...document.querySelectorAll('#top nav.toc a')].map((a) => [a.getAttribute('href'), a.textContent.trim()]));
  check(G, 'landing: intro lists all 7 chapters in story order with their names', toc.length === 7 && toc.every(([h], i) => h === `#ch-${['earth', 'energy', 'ocean', 'density', 'stommel', 'seaice', 'icesheet'][i]}`) && toc.every(([, t]) => /[A-Za-z]{3}/.test(t)), JSON.stringify(toc));
  check(G, 'landing: intro (h1 + lede) visible on load, no chapter card yet', await L.page.locator('#top h1').isVisible() && await L.page.locator('#top .lede').isVisible());
  await shot(L.page, 'm12-landing.png');
  if (toc.length === 7) {
    await L.page.locator('#top nav.toc a').nth(4).click();
    await L.page.waitForTimeout(300);
    check(G, 'landing: clicking chapter 5 in the index opens the Stommel chapter', (await L.page.evaluate(() => window.__CIM.scene())) === 'stommel');
  } else check(G, 'landing: clicking chapter 5 in the index opens the Stommel chapter', false, 'no index');
  for (const id of ORDER) {
    await L.page.evaluate((x) => window.__CIM.goBeat(x, '_open'), id);
    await L.page.waitForTimeout(500);
    const audit = await L.page.evaluate(() => {
      const issues = [];
      document.querySelectorAll('#controlbar button').forEach((b) => { if (!(b.getAttribute('aria-label') || b.textContent).trim()) issues.push('unnamed button'); });
      document.querySelectorAll('#controlbar input').forEach((i) => { if (!(i.labels?.length || i.getAttribute('aria-label') || i.getAttribute('aria-labelledby'))) issues.push('unlabelled input ' + i.id); });
      const c = document.querySelector('#stage-3d canvas'); if (!c || (c.getAttribute('aria-label') || '').length < 20) issues.push('canvas description missing');
      const ids = [...document.querySelectorAll('[id]')].map((e) => e.id); const dup = ids.filter((x, i) => ids.indexOf(x) !== i); if (dup.length) issues.push('duplicate ids ' + dup.slice(0, 4).join(','));
      return { issues, canvas: c?.getAttribute('aria-label')?.slice(0, 40) };
    });
    check(G, `a11y ${id}: dock controls named/labelled, canvas described, ids unique`, audit.issues.length === 0, audit.issues.join('; ') || audit.canvas);
    const f0 = await L.page.evaluate(() => window.__CIM.frames());
    await L.page.waitForTimeout(1500);
    const fps = ((await L.page.evaluate(() => window.__CIM.frames())) - f0) / 1.5;
    check(G, `frame rate ${id} (SwiftShader software GL) ${fps.toFixed(1)} fps ≥ 5`, fps >= 5, fps);
  }
  check(G, 'landing session: no external requests', L.external.length === 0, L.external.join(', '));
  check(G, 'landing session: no console errors', L.errors.length === 0, L.errors.join(' | '));
  await L.ctx.close();
  const rm = await open({ reducedMotion: 'reduce' });
  for (const [id, beat] of [['density', 'cool'], ['stommel', 'thermal'], ['seaice', 'drift'], ['icesheet', 'melt']]) {
    await rm.page.evaluate(([x, y]) => window.__CIM.goBeat(x, y), [id, beat]);
    check(G, `reduced motion ${id}/${beat}: camera jumps instead of gliding`, !(await rm.page.evaluate(() => window.__CIM.flying())));
  }
  check(G, 'reduced motion: no errors', rm.errors.length === 0, rm.errors.join(' | '));
  await rm.ctx.close();
}

export { overlaps };
