// M13 · CIM-03 "explain everything": equation terms with live values, chain arrows that say what they do,
// every arrow/object label visible (desktop and phone), compact phone dock, sea-ice force balance.
import { CHAPTERS } from '../../../src/story/chapters.js';
import { TERMS, LINKS } from '../../../src/story/terms.js';

const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;

// Key labels (arrows and the objects they act on) that the scene wants shown but that ended up hidden.
const missingKeys = (page) => page.evaluate(() => [...document.querySelectorAll('#stage-3d .label3d.key')]
  .filter((l) => l.dataset.want === '1' && getComputedStyle(l).display !== 'none' && !l.hidden && getComputedStyle(l).visibility === 'hidden')
  .map((l) => l.textContent.trim().slice(0, 40)));
const labelClashes = (page) => page.evaluate(() => {
  const ok = (e) => e && !e.hidden && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect().width > 0;
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const blk = ['#plot', '#chain', '#controlbar', '.beat.active .card'].map((s) => [s, document.querySelector(s)]).filter(([, e]) => ok(e)).map(([s, e]) => [s, e.getBoundingClientRect()]);
  const ls = [...document.querySelectorAll('#stage-3d .label3d')].filter(ok);
  const out = [];
  for (const l of ls) for (const [n, r] of blk) if (hit(l.getBoundingClientRect(), r)) out.push(`${l.textContent.trim().slice(0, 20)} × ${n}`);
  for (let i = 0; i < ls.length; i++) for (let j = i + 1; j < ls.length; j++) if (hit(ls[i].getBoundingClientRect(), ls[j].getBoundingClientRect())) out.push(`${ls[i].textContent.trim().slice(0, 14)} × ${ls[j].textContent.trim().slice(0, 14)}`);
  return out;
});
async function settle(page) {
  await page.waitForFunction(() => !window.__CIM.flying(), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(450);
}

export async function gateM13({ open, check, shot }) {
  const G = 'M13';
  const { ctx, page, errors } = await open();

  // ---- 1. equation explainer: every Equation drawer lists its symbols, with live model values
  for (const ch of CHAPTERS) for (const b of ch.beats.filter((x) => x.eq)) {
    const key = `${ch.id}/${b.id}`;
    await page.evaluate(([s, x]) => window.__CIM.goBeat(s, x), [ch.id, b.id]);
    await page.locator(`#beat-${ch.id}-${b.id} .d-eq > summary`).click();
    await page.waitForTimeout(260);
    const rows = await page.evaluate((k) => [...document.querySelectorAll(`.terms[data-key="${k}"] li`)].map((li) => ({ sym: li.querySelector('.sym')?.textContent, lv: li.querySelector('.lv')?.textContent ?? null, w: li.getBoundingClientRect().width })), key);
    const want = TERMS[key];
    const liveWant = want.filter((t) => t.v).length, liveGot = rows.filter((r) => r.lv && r.lv.trim() && r.lv !== '—').length;
    check(G, `${key}: ${want.length} symbols explained, ${liveWant} with a live value`, rows.length === want.length && rows.every((r) => r.w > 0) && liveGot >= liveWant - 1 && liveGot >= Math.min(1, liveWant), `${rows.length}/${want.length} rows, live ${liveGot}/${liveWant}`);
    await page.locator(`#beat-${ch.id}-${b.id} .d-eq > summary`).click();
  }

  // live value tracks the model, and the row flags the direction of change
  await page.evaluate(() => window.__CIM.goBeat('energy', 'double'));
  await page.locator('#beat-energy-double .d-eq > summary').click();
  await page.evaluate(() => { const a = window.__CIM.api('energy'); a.pause(); a.set({ co2: 560 }); });
  await page.waitForTimeout(300);
  const f560 = await page.locator('.terms[data-key="energy/double"] li[data-t="0"] .lv').textContent();
  await page.evaluate(() => window.__CIM.api('energy').set({ co2: 1120 }));
  await page.waitForTimeout(300);
  const f1120 = await page.locator('.terms[data-key="energy/double"] li[data-t="0"] .lv').textContent();
  const up = await page.locator('.terms[data-key="energy/double"] li[data-t="0"]').evaluate((li) => li.classList.contains('up'));
  check(G, 'live term: F_CO₂ reads +3.71 at 560 ppm and +7.42 at 1120 ppm, flagged ▲ while rising', /\+3\.71/.test(f560) && /\+7\.42/.test(f1120) && up, `${f560} → ${f1120}, up=${up}`);
  await shot(page, 'm13-equation-terms.png');
  await page.locator('#beat-energy-double .d-eq > summary').click();

  // ---- 2. chain arrows say what they do
  for (const ch of CHAPTERS) {
    await page.evaluate((s) => window.__CIM.goBeat(s, '_open'), ch.id);
    await page.waitForTimeout(200);
    const c = await page.evaluate(() => ({ verbs: [...document.querySelectorAll('#chain .link .verb')].map((v) => ({ t: v.textContent, w: v.getBoundingClientRect().width, r: v.getBoundingClientRect().toJSON() })), nodes: [...document.querySelectorAll('#chain .node')].map((n) => n.getBoundingClientRect().toJSON()), cap: document.getElementById('chain-cap').textContent, capW: document.getElementById('chain-cap').getBoundingClientRect().width, rows: new Set([...document.querySelectorAll('#chain .node')].map((n) => Math.round(n.getBoundingClientRect().top))).size }));
    const clash = c.verbs.some((v) => v.w > 0 && c.nodes.some((n) => hit(v.r, n)));
    const onArrows = c.verbs.every((v) => v.w > 0) && c.rows === 1;
    const inCaption = c.capW > 0 && LINKS[ch.id].some((v) => c.cap.includes(`→ ${v} →`));
    check(G, `desktop ${ch.id}: chain arrows say what they do (verbs on one line, or the focused link in a caption), no overlap`, JSON.stringify(c.verbs.map((v) => v.t)) === JSON.stringify(LINKS[ch.id]) && (onArrows || inCaption) && !clash, `${onArrows ? 'verbs' : 'caption: ' + c.cap} rows=${c.rows}`);
  }

  // ---- 3. every key label (arrow or object meaning) visible and clear, desktop, every beat
  for (const ch of CHAPTERS) for (const bid of ['_open', ...ch.beats.map((x) => x.id), '_free']) {
    await page.evaluate(([s, x]) => window.__CIM.goBeat(s, x), [ch.id, bid]);
    await settle(page);
    const miss = await missingKeys(page), cl = await labelClashes(page);
    check(G, `desktop ${ch.id}/${bid}: every arrow/object label shown and clear of UI and each other`, miss.length === 0 && cl.length === 0, [...miss.map((m) => `hidden: ${m}`), ...cl].join('; '));
  }

  // ---- 4. physics of the new force arrows: air stress + water drag + Coriolis = 0 (free drift)
  await page.evaluate(() => window.__CIM.goBeat('seaice', 'drift'));
  await settle(page);
  const fb = await page.evaluate(() => { const d = window.__CIM.debug('seaice'); const s = Math.hypot(...d.wind); const ta = [1.3 * 0.0012 * s * d.wind[0], 1.3 * 0.0012 * s * d.wind[1]]; return { ta, ...d.forces }; });
  const res = Math.hypot(fb.ta[0] + fb.drag[0] + fb.cor[0], fb.ta[1] + fb.drag[1] + fb.cor[1]), ta = Math.hypot(...fb.ta);
  check(G, 'sea-ice force arrows balance: |τ_air + drag + Coriolis| < 0.1 % of τ_air; Coriolis ≪ drag', res < 1e-3 * ta && Math.hypot(...fb.cor) < 0.5 * Math.hypot(...fb.drag), `residual ${res.toExponential(2)} of ${ta.toFixed(4)}`);
  await shot(page, 'm13-seaice-forces.png');
  await page.evaluate(() => window.__CIM.goBeat('stommel', 'fresh'));
  await settle(page);
  const fl = await page.locator('#stage-3d .label3d', { hasText: 'fresh water in' }).count();
  check(G, 'Stommel: fresh-water input is drawn and labelled', fl === 1, String(fl));
  await shot(page, 'm13-stommel-fresh.png');
  await ctx.close();
  check(G, 'desktop: no console errors', errors.length === 0, errors.join(' | '));

  // ---- 5. medium width: chain verbs fall back to a caption row
  const md = await open({ viewport: { width: 1024, height: 768 } });
  await md.page.evaluate(() => window.__CIM.goBeat('energy', 'double'));
  await md.page.waitForTimeout(300);
  const cap = await md.page.evaluate(() => { const c = document.getElementById('chain-cap'); return { t: c?.textContent ?? '', w: c?.getBoundingClientRect().width ?? 0 }; });
  check(G, '1024 px: chain caption names the focused link', cap.w > 0 && /→ traps infrared →/.test(cap.t), cap.t);
  await md.ctx.close();

  // ---- 6. phone: compact dock, labels shown, no lone arrows, readable equations
  const mo = await open({ viewport: { width: 390, height: 844 }, isMobile: true });
  const P = mo.page;
  for (const ch of CHAPTERS) {
    for (const bid of ['_open', ...ch.beats.map((x) => x.id), '_free']) {
      await P.evaluate(([s, x]) => window.__CIM.goBeat(s, x), [ch.id, bid]);
      await settle(P);
      const miss = await missingKeys(P), cl = await labelClashes(P);
      check(G, `phone ${ch.id}/${bid}: every arrow/object label shown and clear`, miss.length === 0 && cl.length === 0, [...miss.map((m) => `hidden: ${m}`), ...cl].join('; '));
    }
    const lone = await P.evaluate(() => [...document.querySelectorAll('#chain .link')].filter((l) => { const n = l.nextElementSibling.getBoundingClientRect(), r = l.getBoundingClientRect(); return r.top < n.top - 1 || r.bottom > n.bottom + 1; }).length);
    check(G, `phone ${ch.id}: every chain arrow sits on the same row as the node it points to`, lone === 0, String(lone));
  }
  // compact dock in a guided beat, everything in free play and after "All controls"
  await P.evaluate(() => window.__CIM.goBeat('energy', 'double'));
  await settle(P);
  const dk = async () => P.evaluate(() => { const b = document.querySelector('#controlbar'); const vis = (e) => e.getBoundingClientRect().width > 0; return { h: b.getBoundingClientRect().height, sliders: [...b.querySelectorAll('.slider')].filter(vis).length, all: b.querySelectorAll('.slider').length, spot: vis(document.getElementById('g-co2')), more: b.querySelector('.more')?.textContent ?? '' }; });
  const c1 = await dk();
  check(G, 'phone guided beat: dock shows the spotlighted control only, plus "All controls"', c1.sliders === 1 && c1.spot && /All controls/.test(c1.more) && c1.h < 150, JSON.stringify(c1));
  await shot(P, 'm13-phone-compact-dock.png');
  await P.locator('#controlbar .more').click();
  await P.waitForTimeout(200);
  const c2 = await dk();
  check(G, 'phone: "All controls" reveals every control', c2.sliders === c2.all && /Fewer/.test(c2.more), JSON.stringify(c2));
  await P.evaluate(() => window.__CIM.goBeat('energy', '_free'));
  await settle(P);
  const c3 = await dk();
  check(G, 'phone free play: every control shown', c3.sliders === c3.all, JSON.stringify(c3));
  // equation drawer readable on a phone: no sideways overflow of the card
  await P.evaluate(() => window.__CIM.goBeat('seaice', 'drift'));
  await P.locator('#beat-seaice-drift .d-eq > summary').click();
  await P.waitForTimeout(300);
  await P.locator('#beat-seaice-drift .d-eq').scrollIntoViewIfNeeded();
  const ov = await P.evaluate(() => { const c = document.querySelector('#beat-seaice-drift .card'); return { sw: c.scrollWidth, cw: c.clientWidth, doc: document.documentElement.scrollWidth, vw: innerWidth }; });
  check(G, 'phone: an open Equation drawer fits the screen width', ov.sw <= ov.cw + 1 && ov.doc <= ov.vw, JSON.stringify(ov));
  const nameW = await P.evaluate(() => Math.min(...[...document.querySelectorAll('#beat-seaice-drift .terms .nm')].map((e) => e.getBoundingClientRect().width)));
  check(G, 'phone: every term meaning gets a readable width (≥ 200 px), even next to long symbols', nameW >= 200, nameW.toFixed(0));
  const missOpen = await missingKeys(P);
  check(G, 'phone: in-world labels stay visible while a long story card scrolls under the stage', missOpen.length === 0, missOpen.join('; '));
  await shot(P, 'm13-phone-equation.png');
  await mo.ctx.close();
  check(G, 'phone: no console errors', mo.errors.length === 0, mo.errors.join(' | '));
}
