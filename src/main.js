// Climate in Motion · scroll-story shell: pinned 3D stage, chapters of one-sentence beats,
// cause→effect chain, Why?/Equation drawers, live plot, accessibility and keyboard.
import * as THREE from 'three';
import data from './generated/climate_data.json';
import m1 from '../results/m1_validation.json';
import { createEarthScene } from './scenes/earthScene.js';
import { createEnergyScene } from './scenes/energyScene.js';
import { createOceanScene } from './scenes/oceanScene.js';
import { createDensityScene } from './scenes/densityScene.js';
import { createStommelScene } from './scenes/stommelScene.js';
import { createSeaIceScene } from './scenes/seaiceScene.js';
import { createIceSheetScene } from './scenes/icesheetScene.js';
import { renderPredict, renderSpeak } from './learning/widgets.js';
import { CHAPTERS } from './story/chapters.js';
import { pickActive, createTween, changedFrom, litLinks } from './story/engine.js';

export const VERSION = '0.2.0';
const FLY_SECONDS = 1.6;

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

const tagHTML = (t) => (t === 'measured' ? '<span class="tag data">measured</span>' : t === 'illustrative' ? '<span class="tag illus">illustrative</span>' : '<span class="tag model">model</span>');

function beatHTML(ch, b, i) {
  const why = b.why ? `<details class="drawer d-why"><summary>Why?</summary><p>${b.why}</p></details>` : '';
  const eq = b.eq ? `<details class="drawer d-eq"><summary>Equation</summary><p class="eq">${b.eq.html}</p><p class="cite">Lecture: ${b.eq.cite}</p></details>` : '';
  return `<article class="beat" data-scene="${ch.id}" data-beat="${b.id}" id="beat-${ch.id}-${b.id}">
    <div class="card"><p class="step-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</p><p class="say">${b.text}</p>${why || eq ? `<div class="drawers">${why}${eq}</div>` : ''}</div></article>`;
}

function chapterHTML(ch, scene) {
  const beats = [];
  ch.beats.forEach((b, i) => {
    beats.push(beatHTML(ch, b, i));
    if (ch.predictAfter === b.id) beats.push(`<article class="beat predict" data-scene="${ch.id}" data-beat="_predict"><div class="card" id="${ch.id}-predict-slot"></div></article>`);
  });
  return `<section class="chapter" id="ch-${ch.id}" data-scene="${ch.id}" aria-labelledby="ch-${ch.id}-title" style="--acc:${scene.color}">
    <header class="beat opener" data-scene="${ch.id}" data-beat="_open">
      <p class="kicker">${ch.kicker} ${tagHTML(ch.tag)}</p>
      <h2 id="ch-${ch.id}-title">${ch.title}</h2>
    </header>
    ${beats.join('')}
    <article class="beat free" data-scene="${ch.id}" data-beat="_free"><div class="card">
      <p class="step-n" aria-hidden="true">Free play</p><p class="say">${ch.free}</p>
      <details class="drawer d-exam"><summary>Exam practice · speak aloud</summary><div id="${ch.id}-speak-slot"></div></details>
      ${scene.sources ? `<details class="drawer d-src"><summary>Sources &amp; checks</summary>${scene.sources()}</details>` : ''}
    </div></article>
  </section>`;
}

function boot() {
  const $ = (id) => document.getElementById(id);
  const stage3d = $('stage-3d'), stage2d = $('stage-2d'), stageText = $('stage-text');
  const cmp = m1.method_sensitivity.cos_weighted;
  const validation = { n: cmp.n, rmse: cmp.rmse, maxAll: cmp.max_abs_diff, worst: cmp.worst_year, max1950: m1.method_sensitivity.cos_max_abs_1950_on };

  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let flight = null;
  const app = {
    data, validation, stage3d, renderer: null, webgl: hasWebGL(),
    reducedMotion: !!mq?.matches, textView: false, active: null, answers: {}, timers: [],
    announce(msg) { const l = $('live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); },
    isTextView: () => app.textView, activeId: () => app.active?.id,
    refreshText() { stageText.innerHTML = app.active.textView(); },
    /** Glide a camera to a preset; instant under reduced motion. Dragging the view cancels the flight. */
    fly(camera, controls, { pos, target }) {
      const d = app.reducedMotion ? 0 : FLY_SECONDS;
      app.lastCamera = camera;
      flight = { camera, controls, pos: createTween(camera.position.toArray()).to(pos, d), tgt: createTween(controls.target.toArray()).to(target, d) };
      stepFlight(0);
    },
    flying: () => !!flight,
    /** Shift the projection so the 3D subject sits in the free area right of the story column. */
    frame(camera, w, h) {
      const wide = w >= 900;
      const left = wide ? Math.min(460, w * 0.36) : 0;
      const bar = $('controlbar').getBoundingClientRect(), st = $('stage').getBoundingClientRect();
      const bottom = bar.height ? Math.max(0, st.bottom - bar.top) : 0;
      const ch = $('chain').getBoundingClientRect();
      const top = wide ? 64 : Math.max(40, ch.height ? ch.bottom - st.top + 6 : 40);
      camera.setViewOffset(w, h, -left / 2, (bottom - top) / 2, w, h);
      camera.updateProjectionMatrix();
    },
  };
  function stepFlight(dt) {
    if (!flight) return;
    flight.camera.position.fromArray(flight.pos.step(dt));
    flight.controls.target.fromArray(flight.tgt.step(dt));
    flight.controls.update();
    if (flight.pos.done() && flight.tgt.done()) flight = null;
  }

  if (app.webgl) {
    try {
      app.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      app.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      app.renderer.outputColorSpace = THREE.SRGBColorSpace;
      app.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      app.renderer.domElement.tabIndex = 0;
      app.renderer.domElement.setAttribute('role', 'img');
      app.renderer.domElement.addEventListener('pointerdown', () => { flight = null; });
      stage3d.appendChild(app.renderer.domElement);
    } catch (err) {
      app.webgl = false; app.renderer = null;
      console.warn('WebGL renderer failed, using 2D fallback', err?.message);
    }
  }
  document.body.classList.toggle('no-webgl', !app.webgl);

  const scenes = [createEarthScene(app), createEnergyScene(app), createOceanScene(app), createDensityScene(app), createStommelScene(app), createSeaIceScene(app), createIceSheetScene(app)];
  const chapters = CHAPTERS.filter((c) => scenes.some((s) => s.id === c.id));
  const sceneOf = (id) => scenes.find((s) => s.id === id);
  const chapterOf = (id) => chapters.find((c) => c.id === id);

  // ---------------------------------------------------------------- story DOM
  $('chapters').innerHTML = chapters.map((c) => chapterHTML(c, sceneOf(c.id))).join('');
  for (const c of chapters) {
    renderPredict($(`${c.id}-predict-slot`), c.id, app);
    renderSpeak($(`${c.id}-speak-slot`), c.id, app);
  }
  $('foot').innerHTML = `<details><summary>3D models in this story (text descriptions)</summary><ul>${scenes.flatMap((s) => s.modelMeta).filter((m, i, a) => a.findIndex((x) => x.title === m.title) === i).map((m) => `<li><b>${m.title}</b>: ${m.description} <i>(${m.license})</i></li>`).join('')}</ul></details>
    <p>Climate in Motion v${VERSION} · Md Akhlakur Rahman, Leipzig · built for teaching; not a forecast and not an official University of Leipzig product. Measured data: NASA GISTEMP v4 via NOAA PSL. Toy models are labelled <span class="tag model">model</span>. Lecture references: Dynamics of the Global Climate System, Univ. Leipzig. Runs fully offline.</p>`;
  const beats = [...document.querySelectorAll('.beat')];

  const tabs = $('tabs');
  tabs.innerHTML = chapters.map((c) => `<button type="button" class="tab" id="tab-${c.id}" data-id="${c.id}" aria-current="false" aria-label="${c.num} ${c.label}" title="${c.label} (${c.num})" style="--tabc:${sceneOf(c.id).color}"><span class="num">${c.num}</span><span class="lbl">${c.label}</span></button>`).join('');
  tabs.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) jumpTo(b.dataset.id); });
  $('toc').innerHTML = chapters.map((c) => `<li style="--tabc:${sceneOf(c.id).color}"><a href="#ch-${c.id}" data-id="${c.id}"><span class="num">${String(c.num).padStart(2, '0')}</span>${c.label}</a></li>`).join('');
  $('toc').addEventListener('click', (e) => { const a = e.target.closest('a[data-id]'); if (a) { e.preventDefault(); jumpTo(a.dataset.id); } });

  // ---------------------------------------------------------------- chain
  const chainEl = $('chain');
  let chainPrev = null, chainLitUntil = 0, chainFocus = -1;
  function renderChain(ch) {
    chainPrev = null; chainFocus = -1;
    chainEl.innerHTML = ch.chain.map((label, i) => `${i ? `<li class="link" data-i="${i - 1}" aria-hidden="true"><i></i></li>` : ''}<li class="node" data-i="${i}"><span class="k">${label}</span><b class="v"></b></li>`).join('');
  }
  function applyChainClasses(from, flash) {
    const n = chainEl.querySelectorAll('.node').length;
    const lit = new Set(litLinks(n, from));
    chainEl.querySelectorAll('.link').forEach((l) => l.classList.toggle('lit', flash && lit.has(Number(l.dataset.i))));
    chainEl.querySelectorAll('.node').forEach((nd) => {
      const i = Number(nd.dataset.i);
      nd.classList.toggle('lit', flash && from >= 0 && i >= from);
      nd.classList.toggle('focus', i === chainFocus);
    });
  }
  function pollChain(now) {
    const vals = app.active?.chainValues?.();
    if (!vals) return;
    const from = changedFrom(chainPrev, vals);
    if (chainPrev && from >= 0) { chainLitUntil = now + 900; chainEl.dataset.from = String(from); }
    if (from >= 0) chainEl.querySelectorAll('.node .v').forEach((v, i) => { if (v.textContent !== vals[i]) v.textContent = vals[i]; });
    chainPrev = vals;
    const flashing = now < chainLitUntil;
    applyChainClasses(flashing ? Number(chainEl.dataset.from) : -1, flashing);
    chainEl.classList.toggle('live', flashing);
  }

  // ---------------------------------------------------------------- scenes
  function setNotice(text) { const n = $('notice'); n.hidden = !text; n.textContent = text || ''; }

  function activate(id) {
    const next = sceneOf(id) ?? scenes[0];
    if (app.active === next) return;
    app.active?.deactivate();
    flight = null;
    app.active = next;
    document.body.dataset.scene = next.id;
    document.body.style.setProperty('--accent', next.color);
    tabs.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-current', String(b.dataset.id === next.id)));
    app.timers.splice(0).forEach((stop) => stop());
    next.buildControls($('controlbar'));
    renderChain(chapterOf(next.id));
    $('plot').innerHTML = '';
    next.buildPlot?.($('plot'));
    stage3d.hidden = !app.webgl || app.textView;
    stage2d.hidden = app.webgl || app.textView;
    if (!app.webgl) { next.fallback2D(stage2d); setNotice('3D graphics (WebGL) are not available in this browser, so a flat 2D view is shown. All numbers and controls still work.'); }
    next.activate();
    if (app.textView) app.refreshText();
    pollChain(performance.now()); // fill chain values first: on phones its wrapped height sets the camera framing
    resize();
    app.announce(`Chapter ${chapterOf(next.id).num}: ${chapterOf(next.id).label}`);
  }

  // ---------------------------------------------------------------- beats
  let activeBeat = null;
  function spotlight(beatDef, free) {
    const bar = $('controlbar');
    bar.classList.toggle('free', free);
    bar.classList.toggle('guided', !free);
    bar.querySelectorAll('.spot').forEach((e) => e.classList.remove('spot'));
    if (beatDef?.spot) {
      const el = bar.querySelector(`#${beatDef.spot}`);
      const box = el?.closest('.slider') || el;
      box?.classList.add('spot');
      if (box && bar.scrollHeight > bar.clientHeight) { // keep the spotlighted control inside a scrolling dock (no scrollIntoView: it would move the page)
        const r = box.getBoundingClientRect(), q = bar.getBoundingClientRect();
        if (r.top < q.top || r.bottom > q.bottom) bar.scrollTop += r.top - q.top - 6;
      }
    }
  }
  function setBeat(el) {
    if (activeBeat === el) return;
    activeBeat?.classList.remove('active');
    activeBeat = el; el.classList.add('active');
    const sid = el.dataset.scene, bid = el.dataset.beat;
    activate(sid);
    const ch = chapterOf(sid);
    const def = ch.beats.find((b) => b.id === bid);
    chainFocus = def?.light ?? -1;
    spotlight(def, bid === '_free');
    applyChainClasses(-1, false);
    app.active.applyBeat?.(bid);
    if (def) app.announce(def.text);
  }
  function focusLine() {
    const st = $('stage').getBoundingClientRect();
    return window.innerWidth >= 900 ? window.innerHeight * 0.55 : (st.bottom + window.innerHeight) / 2;
  }
  function onScroll() {
    const centers = beats.map((b) => { const r = b.getBoundingClientRect(); return r.top + r.height / 2; });
    const i = pickActive(centers, focusLine());
    if (i >= 0) setBeat(beats[i]);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    $('progress').style.transform = `scaleX(${max > 0 ? window.scrollY / max : 0})`;
  }
  let scrollQueued = false;
  window.addEventListener('scroll', () => { if (!scrollQueued) { scrollQueued = true; requestAnimationFrame(() => { scrollQueued = false; onScroll(); }); } }, { passive: true });

  function scrollToBeat(el) {
    const r = el.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + r.height / 2 - focusLine(), behavior: 'instant' });
    onScroll();
  }
  function jumpTo(id) { const el = document.querySelector(`#ch-${id} .opener`); if (el) scrollToBeat(el); }
  function stepBeat(dir) {
    const i = beats.indexOf(activeBeat) + dir;
    if (beats[i]) scrollToBeat(beats[i]);
  }

  // ---------------------------------------------------------------- tools and keys
  function setTextView(on) {
    app.textView = on;
    $('btn-text').setAttribute('aria-pressed', String(on));
    stageText.hidden = !on;
    stage3d.hidden = on || !app.webgl;
    stage2d.hidden = on || app.webgl;
    if (on) { app.refreshText(); stageText.focus(); }
  }
  function setReduced(on) {
    app.reducedMotion = on;
    document.body.classList.toggle('reduced', on);
    $('btn-motion').setAttribute('aria-pressed', String(on));
  }
  setReduced(app.reducedMotion);
  mq?.addEventListener?.('change', (e) => setReduced(e.matches));

  $('btn-text').addEventListener('click', () => setTextView(!app.textView));
  $('btn-motion').addEventListener('click', () => { setReduced(!app.reducedMotion); app.announce(app.reducedMotion ? 'Motion reduced' : 'Motion on'); });
  $('btn-reset').addEventListener('click', () => app.active.reset());
  $('btn-help').addEventListener('click', () => $('help').showModal());

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    const typing = t instanceof HTMLInputElement && t.type !== 'range' && t.type !== 'checkbox' || t instanceof HTMLTextAreaElement || t?.isContentEditable;
    if (typing || $('help').open) return;
    const onSlider = t instanceof HTMLInputElement && t.type === 'range';
    const onCanvas = t === app.renderer?.domElement;
    const k = e.key;
    if (/^[1-9]$/.test(k)) { const c = chapters[Number(k) - 1]; if (c) { jumpTo(c.id); e.preventDefault(); } return; }
    if (k === 'r' || k === 'R') { app.active.reset(); e.preventDefault(); return; }
    if (k === 't' || k === 'T') { setTextView(!app.textView); e.preventDefault(); return; }
    if (k === 'm' || k === 'M') { $('btn-motion').click(); e.preventDefault(); return; }
    if (k === 'j' || k === 'J') { stepBeat(1); e.preventDefault(); return; }
    if (k === 'k' || k === 'K') { stepBeat(-1); e.preventDefault(); return; }
    if (k === '?') { $('help').showModal(); e.preventDefault(); return; }
    if (onSlider || onCanvas) { if (k === ' ' && app.active.onKey(e)) e.preventDefault(); return; }
    if ((t instanceof HTMLButtonElement || t?.tagName === 'SUMMARY') && (k === ' ' || k === 'Enter')) return;
    if (app.active.onKey(e)) e.preventDefault();
  });

  function resize() {
    const r = stage3d.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (app.renderer) app.renderer.setSize(r.width, r.height, false);
    app.active?.resize?.(r.width, r.height);
  }
  new ResizeObserver(resize).observe(stage3d);
  window.addEventListener('resize', () => requestAnimationFrame(onScroll));

  let last = performance.now(), frames = 0;
  setInterval(() => pollChain(performance.now()), 100); // chain reacts at 10 Hz independent of frame rate
  function loop(now) {
    const real = Math.min(0.5, (now - last) / 1000), dt = Math.min(0.1, real); last = now;
    if (!document.hidden && app.active && !app.textView) {
      stepFlight(real); // camera glides keep wall-clock duration even on slow GPUs
      app.active.render(dt);
      frames++;
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.__CIM = {
    version: VERSION, webgl: () => app.webgl, scene: () => app.active.id, frames: () => frames,
    reduced: () => app.reducedMotion, text: () => app.textView,
    debug: (id) => scenes.find((s) => s.id === (id ?? app.active.id))?.debug?.(),
    scenes: () => scenes.map((s) => s.id),
    api: (id) => scenes.find((s) => s.id === id)?.api,
    activate: (id) => jumpTo(id),
    beat: () => ({ scene: activeBeat?.dataset.scene, beat: activeBeat?.dataset.beat }),
    goBeat: (sid, bid) => { const el = document.querySelector(`.beat[data-scene="${sid}"][data-beat="${bid}"]`); if (el) scrollToBeat(el); return !!el; },
    flying: () => app.flying(),
    cam: () => app.lastCamera?.position.toArray() ?? null,
    chain: () => ({ values: [...chainEl.querySelectorAll('.node .v')].map((v) => v.textContent), lit: [...chainEl.querySelectorAll('.link.lit')].map((l) => Number(l.dataset.i)), focus: chainFocus }),
  };
  const fromHash = location.hash.replace('#', '');
  if (scenes.some((s) => s.id === fromHash)) jumpTo(fromHash); else { activate(scenes[0].id); onScroll(); }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
