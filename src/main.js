// Climate in Motion · app shell: scene switching, shared renderer, accessibility and keyboard.
import * as THREE from 'three';
import data from './generated/climate_data.json';
import m1 from '../results/m1_validation.json';
import { createEarthScene } from './scenes/earthScene.js';
import { createEnergyScene } from './scenes/energyScene.js';
import { createOceanScene } from './scenes/oceanScene.js';
import { renderPredict, renderSpeak } from './learning/widgets.js';

function footerHTML(scene) {
  const models = scene.modelMeta.map((m) => `<li><b>${m.title}</b>: ${m.description} <i>(${m.license})</i></li>`).join('');
  return `<div class="foot"><details><summary>3D models in this scene (text descriptions)</summary><ul>${models}</ul></details>
    <p>Climate in Motion v${VERSION} · Md Akhlakur Rahman, Leipzig · built for teaching; not a forecast and not an official University of Leipzig product. Measured data: NASA GISTEMP v4 via NOAA PSL. Toy models are labelled <span class="tag model">model</span>. Runs fully offline.</p></div>`;
}

export const VERSION = '0.1.0';

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
  } catch { return false; }
}

function boot() {
  const $ = (id) => document.getElementById(id);
  const stage3d = $('stage-3d'), stage2d = $('stage-2d'), stageText = $('stage-text');
  const cmp = m1.method_sensitivity.cos_weighted;
  const validation = {
    n: cmp.n, rmse: cmp.rmse, maxAll: cmp.max_abs_diff, worst: cmp.worst_year,
    max1950: m1.method_sensitivity.cos_max_abs_1950_on,
  };

  const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const app = {
    data, validation, stage3d, renderer: null, webgl: hasWebGL(),
    reducedMotion: !!mq?.matches, textView: false, active: null, answers: {}, timers: [],
    announce(msg) { const l = $('live'); l.textContent = ''; setTimeout(() => { l.textContent = msg; }, 30); },
    isTextView: () => app.textView, activeId: () => app.active?.id,
    refreshText() { stageText.innerHTML = app.active.textView(); },
  };

  if (app.webgl) {
    try {
      app.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      app.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      app.renderer.outputColorSpace = THREE.SRGBColorSpace;
      app.renderer.domElement.tabIndex = 0;
      app.renderer.domElement.setAttribute('role', 'img');
      stage3d.appendChild(app.renderer.domElement);
    } catch (err) {
      app.webgl = false; app.renderer = null;
      console.warn('WebGL renderer failed, using 2D fallback', err?.message);
    }
  }
  document.body.classList.toggle('no-webgl', !app.webgl);

  const scenes = [createEarthScene(app), createEnergyScene(app), createOceanScene(app)];
  const tabs = $('tabs');
  tabs.innerHTML = scenes.map((s) => `<button class="tab" role="tab" id="tab-${s.id}" aria-controls="panel" aria-selected="false" data-id="${s.id}" style="--tabc:${s.color}"><span class="num">${s.num}</span>${s.label}</button>`).join('');
  tabs.addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) activate(b.dataset.id); });

  function setNotice(text) { const n = $('notice'); n.hidden = !text; n.textContent = text || ''; }

  function activate(id) {
    const next = scenes.find((s) => s.id === id) ?? scenes[0];
    if (app.active === next) return;
    app.active?.deactivate();
    app.active = next;
    document.body.dataset.scene = next.id;
    tabs.querySelectorAll('.tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === next.id)));
    $('hero').innerHTML = next.hero;
    next.buildPanel($('panel'));
    app.timers.splice(0).forEach((stop) => stop());
    renderPredict($('panel').querySelector('[id$="-predict-slot"]'), next.id, app);
    renderSpeak($('panel').querySelector('[id$="-speak-slot"]'), next.id, app);
    $('panel').insertAdjacentHTML('beforeend', footerHTML(next));
    next.buildControls($('controlbar'));
    stage3d.hidden = !app.webgl || app.textView;
    stage2d.hidden = app.webgl || app.textView;
    if (!app.webgl) { next.fallback2D(stage2d); setNotice('3D graphics (WebGL) are not available in this browser, so a flat 2D view is shown. All numbers and controls still work.'); }
    next.activate();
    if (app.textView) app.refreshText();
    resize();
    app.announce(`Scene ${next.num}: ${next.label}`);
  }

  function setTextView(on) {
    app.textView = on;
    $('btn-text').setAttribute('aria-pressed', String(on));
    stageText.hidden = !on;
    stage3d.hidden = on || !app.webgl;
    stage2d.hidden = on || app.webgl;
    $('hero').hidden = on;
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
    const typing = t instanceof HTMLInputElement && t.type !== 'range' || t instanceof HTMLTextAreaElement || t?.isContentEditable;
    if (typing || $('help').open) return;
    const onSlider = t instanceof HTMLInputElement && t.type === 'range';
    const onCanvas = t === app.renderer?.domElement;
    const k = e.key;
    if (['1', '2', '3'].includes(k)) { const s = scenes[Number(k) - 1]; if (s) { activate(s.id); e.preventDefault(); } return; }
    if (k === 'r' || k === 'R') { app.active.reset(); e.preventDefault(); return; }
    if (k === 't' || k === 'T') { setTextView(!app.textView); e.preventDefault(); return; }
    if (k === 'm' || k === 'M') { $('btn-motion').click(); e.preventDefault(); return; }
    if (k === '?') { $('help').showModal(); e.preventDefault(); return; }
    if (onSlider || onCanvas) { if (k === ' ' && app.active.onKey(e)) e.preventDefault(); return; }
    if (t instanceof HTMLButtonElement && (k === ' ' || k === 'Enter')) return;
    if (app.active.onKey(e)) e.preventDefault();
  });

  function resize() {
    const r = stage3d.getBoundingClientRect();
    if (!r.width || !r.height) return;
    if (app.renderer) app.renderer.setSize(r.width, r.height, false);
    app.active?.resize?.(r.width, r.height);
  }
  new ResizeObserver(resize).observe(stage3d);

  let last = performance.now(), frames = 0;
  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!document.hidden && app.active && !app.textView) { app.active.render(dt); frames++; }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  window.__CIM = {
    version: VERSION, webgl: () => app.webgl, scene: () => app.active.id, frames: () => frames,
    reduced: () => app.reducedMotion, text: () => app.textView,
    debug: (id) => scenes.find((s) => s.id === (id ?? app.active.id))?.debug?.(),
    scenes: () => scenes.map((s) => s.id),
    api: (id) => scenes.find((s) => s.id === id)?.api,
    activate: (id) => activate(id),
  };
  const fromHash = location.hash.replace('#', '');
  activate(scenes.some((s) => s.id === fromHash) ? fromHash : scenes[0].id);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
