// Chapter 5 · Stommel two-box thermohaline model (lecture 03 Ocean, slide 7). Toy model, labelled.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as M from '../science/stommel.js';
import { createArrow } from '../../models/arrow.js';
import { createStarfield, mulberry32 } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';
import { lineChart } from '../render/chart.js';

export const meta = {
  id: 'stommel-boxes', title: 'Two ocean boxes joined by pipes',
  description: 'Two glass basins, the warm tropics on the left and a cold polar sea on the right, joined by a surface pipe and a deep pipe; glowing particles show which way the water circulates.',
  license: 'MIT, original procedural geometry',
};

const BASE = M.defaults();
const YEARS_PER_SECOND = 40;
const X2 = -2.3, X1 = 2.3, YTOP = 0.95, YBOT = -0.95;
const sgn = (x, d = 2) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(d);
const tempColour = (T) => new THREE.Color(0x4aa8ff).lerp(new THREE.Color(0xff7a4d), Math.max(0, Math.min(1, (T - 2) / 26)));
const CAMS = {
  wide: { pos: [0, 2.2, 12.6], target: [0, 0.1, 0] },
  polar: { pos: [6.6, 1.5, 8.2], target: [1.4, -0.1, 0] },
  tropics: { pos: [-6.6, 1.5, 8.2], target: [-1.4, -0.1, 0] },
};
const E_SV = (E, dT) => M.freshwaterSv(M.H_of(E, { ...BASE, dTstar: dT }), BASE);

export function createStommelScene(app) {
  const s = { ...M.fromX(M.steadyStates(0.1)[0].x, BASE), HSv: E_SV(0.1, BASE.dTstar), HgoalSv: null, dT: BASE.dTstar, wa: 1, wb: 1, mode: 'both', year: 0, playing: true };
  let three = null, dom = {}, plot = null, plotKey = '';

  const params = () => ({ ...BASE, dTstar: s.dT, H: M.HfromSv(s.HSv, BASE), alpha: BASE.alpha * s.wa, beta: BASE.beta * s.wb });
  const state = () => ({ T1: s.T1, T2: s.T2, S1: s.S1, S2: s.S2 });
  const q = () => M.flow(state(), params());
  const qSv = () => M.toSv(q(), BASE);
  const qT = () => BASE.k * BASE.alpha * s.dT;
  const E = () => M.E_of(M.HfromSv(s.HSv, BASE), { ...BASE, dTstar: s.dT });
  const drho = () => 1027 * (params().alpha * (s.T2 - s.T1) - params().beta * (s.S2 - s.S1)); // ρ1 − ρ2
  const sinkBox = () => (Math.abs(qSv()) < 0.05 ? 'none' : q() > 0 ? 'polar' : 'tropics');

  function advance(years) {
    const ns = M.step(state(), params(), years);
    Object.assign(s, ns); s.year += years;
  }

  function setMode(mode) {
    s.mode = mode;
    app.announce(mode === 'thermal' ? 'Temperature only: salt effect switched off.' : mode === 'saline' ? 'Salt only: temperature effect switched off.' : 'Temperature and salt both active.');
    syncButtons();
  }

  // ------------------------------------------------------------------ 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060a);
    scene.add(createStarfield({ seed: 31, count: 500 }));
    scene.add(new THREE.HemisphereLight(0xdff2ff, 0x0b1426, 1.1));
    const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(2, 6, 5); scene.add(dl);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    camera.position.fromArray(CAMS.wide.pos);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false });
    controls.target.fromArray(CAMS.wide.target);
    controls.listenToKeyEvents?.(app.renderer.domElement);

    const mkBox = (x) => {
      const g = new THREE.Group(); g.position.x = x;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.6, 2.0), new THREE.MeshPhysicalMaterial({ color: 0xbfdcff, transparent: true, opacity: 0.08, roughness: 0.1, depthWrite: false }));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(glass.geometry), new THREE.LineBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.45 }));
      const water = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.45, 1.9), new THREE.MeshStandardMaterial({ color: 0x3fa0ff, transparent: true, opacity: 0.55, roughness: 0.4, emissive: 0x112233, emissiveIntensity: 0.6, depthWrite: false }));
      water.position.y = -0.05;
      const gauge = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), new THREE.MeshStandardMaterial({ color: 0xf4efe6, emissive: 0xf4efe6, emissiveIntensity: 0.4 }));
      gauge.position.set(x < 0 ? -1.45 : 1.45, 0, 0.9);
      const gaugeFrame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.16, 2.4, 0.16)), new THREE.LineBasicMaterial({ color: 0xa9a49a, transparent: true, opacity: 0.6 }));
      gaugeFrame.position.copy(gauge.position);
      g.add(glass, edges, water, gauge, gaugeFrame);
      scene.add(g);
      return { g, water, gauge };
    };
    const b2 = mkBox(X2), b1 = mkBox(X1);
    const pipeMat = new THREE.MeshPhysicalMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.16, roughness: 0.15, depthWrite: false });
    for (const y of [YTOP, YBOT]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, X1 - X2 - 2.4, 24, 1, true), pipeMat); p.rotation.z = Math.PI / 2; p.position.y = y; scene.add(p); }
    // particles on the loop: surface 2→1, down in 1, deep 1→2, up in 2 (q > 0 direction)
    const N = 140, rnd = mulberry32(9);
    const parts = Array.from({ length: N }, () => ({ u: rnd() * 4, j: [(rnd() - 0.5) * 0.18, (rnd() - 0.5) * 0.18] }));
    const pos = new Float32Array(N * 3);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe8fbff, size: 0.075, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(points);
    const sink = createArrow({ color: 0xffffff, radius: 0.06, headRadius: 0.17, headLength: 0.3, emissive: 0.8 });
    sink.group.rotation.z = -Math.PI / 2; scene.add(sink.group);
    // fresh water H entering (H > 0) or leaving (H < 0, net evaporation) the polar box from above
    const fresh = createArrow({ color: 0x8fd3ff, radius: 0.05, headRadius: 0.15, headLength: 0.26, emissive: 0.8 });
    scene.add(fresh.group);
    const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); scene.add(o); return o; };
    const labels = createLabels(app.stage3d);
    const a2 = anchor(X2, YBOT - 0.75, 1.0), a1 = anchor(X1, YBOT - 0.75, 1.0);
    const L = {
      b2: labels.add(a2, { text: '', cls: 'key' }),
      b1: labels.add(a1, { text: '', cls: 'key' }),
      q: labels.add(anchor(0, YTOP + 0.3, 0), { text: '', cls: 'key' }),
      deep: labels.add(anchor(0, YBOT - 0.3, 0), { text: '', cls: 'small key' }),
      sink: labels.add(sink.group, { text: '', cls: 'small key', offset: [0, -1.7, 0] }),
      fresh: labels.add(fresh.group, { text: '', cls: 'small key', offset: [0, 0.15, 0] }),
      g1: labels.add(b1.gauge, { text: 'bar = salinity', cls: 'small key', offset: [0, -0.25, 0] }),
    };
    three = { scene, camera, controls, b1, b2, a1, a2, parts, points, sink, fresh, labels, L, userMoved: false };
    controls.addEventListener('start', () => { three.userMoved = true; a1.visible = a2.visible = true; });
  }

  function loopPoint(u) {
    const w = X1 - X2 - 2.4, a = X2 + 1.2;
    const k = ((u % 4) + 4) % 4, f = k % 1;
    if (k < 1) return [a + f * w, YTOP];
    if (k < 2) return [X1 - 0.4 + 0 * f, YTOP + (YBOT - YTOP) * f];
    if (k < 3) return [a + w - f * w, YBOT];
    return [X2 + 0.4, YBOT + (YTOP - YBOT) * f];
  }

  function update3D(dt = 0) {
    if (!three) return;
    const { b1, b2, parts, points, sink, L } = three;
    b1.water.material.color.copy(tempColour(s.T1)); b2.water.material.color.copy(tempColour(s.T2));
    const gh = (S) => Math.max(0.05, Math.min(2.4, ((S - 33) / 4) * 2.4));
    for (const b of [[b1, s.S1], [b2, s.S2]]) { const h = gh(b[1]); b[0].gauge.scale.y = h; b[0].gauge.position.y = -1.2 + h / 2; }
    const qq = q() / qT();
    if (!app.reducedMotion) for (const p of parts) p.u += qq * dt * 1.4;
    const arr = points.geometry.attributes.position.array;
    parts.forEach((p, i) => { const [x, y] = loopPoint(p.u); arr[3 * i] = x + p.j[0]; arr[3 * i + 1] = y + p.j[1]; arr[3 * i + 2] = p.j[0] * 0.6; });
    points.geometry.attributes.position.needsUpdate = true;
    const sb = sinkBox();
    sink.setLength(sb === 'none' ? 0 : Math.min(1.6, 0.4 + Math.abs(qq) * 1.2));
    sink.group.position.set(sb === 'tropics' ? X2 : X1, 0.75, 0.2);
    L.b2.set(`Tropics <b>${s.T2.toFixed(1)} °C</b> · S <b>${s.S2.toFixed(2)}</b>`);
    L.b1.set(`Polar sea <b>${s.T1.toFixed(1)} °C</b> · S <b>${s.S1.toFixed(2)}</b>`);
    const qs = qSv();
    L.q.set(qs > 0.05 ? `surface flow → to the pole · q <b>${sgn(qs, 1)} Sv</b>` : qs < -0.05 ? `← reversed: surface flow to the tropics · q <b>${sgn(qs, 1)} Sv</b>` : `flow stalled · q <b>${sgn(qs, 1)} Sv</b>`);
    L.deep.set(qs > 0.05 ? '← deep water returns to the tropics' : qs < -0.05 ? 'deep water flows to the pole →' : '');
    L.deep.el.hidden = Math.abs(qs) <= 0.05;
    L.sink.set(`↓ dense water sinks here (${sb === 'tropics' ? 'tropics' : 'pole'})`);
    L.sink.el.hidden = sb === 'none';
    const H = s.HSv, fl = Math.abs(H) < 0.005 ? 0 : Math.min(1.0, 0.3 + Math.abs(H) * 0.8);
    three.fresh.setLength(fl);
    three.fresh.group.rotation.z = H >= 0 ? -Math.PI / 2 : Math.PI / 2;
    three.fresh.group.position.set(X1 - 0.75, H >= 0 ? 1.4 + fl : 1.4, 0.5);
    L.fresh.set(H >= 0 ? `↓ fresh water in: rain, rivers, melt · H ${sgn(H, 2)} Sv` : `↑ net evaporation · H ${sgn(H, 2)} Sv`);
  }

  // ------------------------------------------------------------------ plot (analytic diagram, our own model)
  function buildPlot(host) {
    dom.plotHost = host;
    const c = M.bifurcationCurve(M.E_of(M.HfromSv(-0.3, BASE), { ...BASE, dTstar: s.dT }), M.E_of(M.HfromSv(1.0, BASE), { ...BASE, dTstar: s.dT }), 161);
    const conv = (arr) => ({ x: arr.map((p) => E_SV(p.E, s.dT)), y: arr.map((p) => M.toSv(p.qRel * qT(), BASE)) });
    const a = conv(c.thermalStable), b = conv(c.thermalUnstable), d = conv(c.saline);
    const top = Math.ceil(M.toSv(qT(), BASE) / 5) * 5 + 5;
    host.innerHTML = `<figcaption><b>Overturning q</b> vs fresh water H <span class="tag model">model</span></figcaption><div id="st-chart"></div>
      <div class="keyline"><span><i></i>stable</span><span><i class="pipe"></i>unstable</span><span><i class="dot"></i>now</span><span>band: two stable states</span></div>`;
    plot = lineChart(host.querySelector('#st-chart'), [{ ...a, cls: 'pub' }, { ...b, cls: 'pipe' }, { ...d, cls: 'pub' }],
      { yTicks: [-10, 0, 10, top].filter((v, i, arr) => arr.indexOf(v) === i), xTicks: [0, 0.5], yLabel: 'q (Sv) against H (Sv)', ariaLabel: `Bifurcation diagram: the thermal branch exists up to H ≈ ${E_SV(0.25, s.dT).toFixed(2)} Sv; between 0 and that value two stable states coexist; beyond it only the reversed saline state remains.` });
    const band = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    const x0 = plot.X(0), x1 = plot.X(E_SV(0.25, s.dT));
    Object.entries({ x: x0, y: plot.Y(top), width: Math.max(0, x1 - x0), height: plot.Y(-10) - plot.Y(top), class: 'band' }).forEach(([k, v]) => band.setAttribute(k, v));
    plot.svg.insertBefore(band, plot.svg.firstChild.nextSibling);
    plotKey = String(s.dT);
    syncPlot();
  }
  function syncPlot() {
    if (!plot) return;
    if (plotKey !== String(s.dT)) { buildPlot(dom.plotHost); return; }
    plot.setMarker(Math.max(-0.3, Math.min(1.0, s.HSv)), qSv());
  }

  // ------------------------------------------------------------------ DOM
  function syncButtons() { dom.bar?.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === s.mode))); }
  function sync() {
    update3D();
    syncPlot();
    if (!dom.H) { if (dom.fallback) drawFallback(); return; }
    dom.H.value = String(s.HSv); dom.dT.value = String(s.dT);
    dom.Hv.textContent = `${sgn(s.HSv, 2)} Sv · E = ${E().toFixed(2)}`;
    dom.dTv.textContent = `${s.dT.toFixed(0)} K`;
    dom.year.textContent = `${Math.floor(s.year)}`;
    dom.H.setAttribute('aria-valuetext', `${s.HSv.toFixed(2)} sverdrup of fresh water into the polar box`);
    dom.dT.setAttribute('aria-valuetext', `${s.dT} kelvin temperature contrast imposed by the atmosphere`);
    dom.chips.innerHTML = `<span class="chip big">q<b>${sgn(qSv(), 1)} Sv</b></span><span class="chip">ρ₁ − ρ₂<b>${sgn(drho(), 3)}</b></span>` +
      `<span class="chip">S tropics − S polar<b>${(s.S2 - s.S1).toFixed(2)}</b></span><span class="chip">Sinking<b>${sinkBox()}</b></span>`;
    if (dom.fallback) drawFallback();
  }

  function buildControls(bar) {
    dom.bar = bar;
    bar.innerHTML = `
      <div class="row">
        <button class="play" id="st-play" type="button" aria-label="Pause model time">❚❚</button>
        <div class="yearbox" aria-hidden="true"><div class="y" id="st-year">0</div><div class="s">model years</div></div>
        <div class="slider"><label for="st-H"><span>Fresh water into the polar box H <span class="tag model">model</span></span><b id="st-Hv"></b></label>
          <input id="st-H" type="range" min="-0.3" max="1" step="0.01" value="${s.HSv}"></div>
        <div class="slider"><label for="st-dT"><span>Thermal forcing T₂* − T₁*</span><b id="st-dTv"></b></label>
          <input id="st-dT" type="range" min="0" max="30" step="1" value="${s.dT}"></div>
      </div>
      <div class="row">
        <div class="pill-row" role="group" aria-label="Which density effects count">
          <button class="choice" type="button" data-mode="both" aria-pressed="true">T and S</button>
          <button class="choice" type="button" data-mode="thermal" aria-pressed="false">Temperature only</button>
          <button class="choice" type="button" data-mode="saline" aria-pressed="false">Salt only</button>
        </div>
        <div class="readouts" id="st-chips"></div>
      </div>`;
    Object.assign(dom, { H: bar.querySelector('#st-H'), Hv: bar.querySelector('#st-Hv'), dT: bar.querySelector('#st-dT'), dTv: bar.querySelector('#st-dTv'), year: bar.querySelector('#st-year'), chips: bar.querySelector('#st-chips'), play: bar.querySelector('#st-play') });
    dom.H.addEventListener('input', () => { s.HgoalSv = null; s.HSv = Number(dom.H.value); sync(); });
    dom.dT.addEventListener('input', () => { s.dT = Number(dom.dT.value); sync(); });
    bar.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    dom.play.addEventListener('click', () => togglePlay());
    syncButtons(); togglePlay(s.playing); sync();
  }
  function togglePlay(force) {
    s.playing = force ?? !s.playing;
    if (dom.play) { dom.play.textContent = s.playing ? '❚❚' : '▶'; dom.play.setAttribute('aria-label', s.playing ? 'Pause model time' : 'Run model time'); }
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const dir = qSv() > 0.05 ? 'poleward at the surface, sinking in the polar box' : qSv() < -0.05 ? 'reversed: sinking in the tropical box' : 'nearly stalled';
    const c2 = `#${tempColour(s.T2).getHexString()}`, c1 = `#${tempColour(s.T1).getHexString()}`;
    const arrow = qSv() >= 0 ? 'M150 70 L250 70' : 'M250 70 L150 70';
    host.innerHTML = `<svg viewBox="0 0 400 240" width="520" role="img" aria-label="Two boxes: tropics ${s.T2.toFixed(1)} degrees, salinity ${s.S2.toFixed(2)}; polar sea ${s.T1.toFixed(1)} degrees, salinity ${s.S1.toFixed(2)}. Overturning ${qSv().toFixed(1)} sverdrup, ${dir}.">
      <defs><marker id="sa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#efe9df"/></marker></defs>
      <rect width="400" height="240" rx="14" fill="#04060a"/>
      <rect x="40" y="50" width="110" height="140" fill="${c2}" opacity=".7"/><rect x="250" y="50" width="110" height="140" fill="${c1}" opacity=".7"/>
      <path d="${arrow}" stroke="#efe9df" stroke-width="4" marker-end="url(#sa)"/>
      <text x="95" y="40" fill="#efe9df" font-size="12" text-anchor="middle">Tropics S ${s.S2.toFixed(2)}</text>
      <text x="305" y="40" fill="#efe9df" font-size="12" text-anchor="middle">Polar S ${s.S1.toFixed(2)}</text>
      <text x="200" y="215" fill="#a9a49a" font-size="12" text-anchor="middle">q = ${qSv().toFixed(1)} Sv · ${dir}</text>
    </svg>`;
  }

  return {
    id: 'stommel', num: 5, label: 'Overturning', color: 'var(--salt)',
    modelMeta: [meta],
    buildControls, buildPlot,
    sources: () => `<ul class="small"><li>Box equations, q ~ ρ₁ − ρ₂, ρᵢ = ρ₀(1 − αTᵢ + βSᵢ): lecture 03 Ocean, slide 7 (Stommel 1961). The slide writes q for the q > 0 case; reversed flow still exchanges |q|.</li><li>Temperatures held at the atmospheric T* (τ_T → 0); H is a virtual salt flux shown as a fresh-water equivalent.</li><li>Illustrative scaling: thermal-only q = 18 Sv, box volume 2.8×10¹⁶ m³, α and β as in chapter 4. The tipping point here is ≈ ${E_SV(0.25, BASE.dTstar).toFixed(2)} Sv; comprehensive models put it nearer 0.1 Sv (lecture figure), so read the shape, not the number.</li></ul>`,
    chainValues: () => [`${sgn(s.HSv, 2)} Sv`, `${s.S1.toFixed(2)} g/kg`, `${sgn(drho(), 3)} kg m⁻³`, `${sgn(qSv(), 1)} Sv`, `${(Math.abs(qSv()) * (s.S2 - s.S1)).toFixed(1)} Sv·g/kg`],
    applyBeat(id) {
      const goE = (E) => { s.HgoalSv = E_SV(E, s.dT); };
      if (id === '_open' || id === 'boxes') { setMode('both'); goE(0.1); fly('wide'); }
      else if (id === 'thermal') { setMode('thermal'); goE(0.1); fly('polar'); }
      else if (id === 'saline') { setMode('saline'); goE(0.1); fly('tropics'); }
      else if (id === 'fresh') { setMode('both'); goE(0.2); fly('polar'); }
      else if (id === 'tip') { setMode('both'); goE(0.32); fly('wide'); }
      togglePlay(true); sync();
    },
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        three.controls.enabled = true; three.labels.show(true);
        app.renderer.domElement.setAttribute('aria-label', meta.description);
      }
      sync();
    },
    deactivate() { if (three) { three.controls.enabled = false; three.labels.show(false); } },
    render(dt) {
      if (s.HgoalSv !== null) {
        const d = s.HgoalSv - s.HSv, r = 0.25 * dt;
        if (app.reducedMotion || Math.abs(d) <= r) { s.HSv = s.HgoalSv; s.HgoalSv = null; } else s.HSv += Math.sign(d) * r;
      }
      const wa = s.mode === 'saline' ? 0 : 1, wb = s.mode === 'thermal' ? 0 : 1;
      for (const [k, g] of [['wa', wa], ['wb', wb]]) { const d = g - s[k]; s[k] = app.reducedMotion || Math.abs(d) <= dt ? g : s[k] + Math.sign(d) * dt; }
      if (s.playing) advance(dt * YEARS_PER_SECOND);
      update3D(dt);
      if (dom.H) { sync(); }
      if (!three) return;
      three.controls.update();
      app.renderer.render(three.scene, three.camera);
      three.labels.update(three.camera, app.renderer.domElement);
    },
    resize(w, h) {
      if (!three) return;
      three.camera.aspect = w / h; three.camera.fov = w < 700 ? 56 : 36;
      app.frame(three.camera, w, h);
    },
    reset() {
      Object.assign(s, M.fromX(M.steadyStates(0.1)[0].x, BASE), { HSv: E_SV(0.1, BASE.dTstar), HgoalSv: null, dT: BASE.dTstar, wa: 1, wb: 1, mode: 'both', year: 0 });
      togglePlay(true); syncButtons(); fly('wide'); sync();
      app.announce('Overturning reset: present-day thermal circulation.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { s.HgoalSv = null; s.HSv = Math.max(-0.3, Math.min(1, +(s.HSv + (e.key === 'ArrowRight' ? 0.05 : -0.05)).toFixed(2))); sync(); return true; }
      if (e.key === ' ') { togglePlay(); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const rows = [
        ['Fresh water into polar box H', s.HSv.toFixed(2), 'Sv (illustrative)'], ['Non-dimensional forcing E', E().toFixed(3), 'tipping at 0.25'],
        ['Tropics T₂ / S₂', `${s.T2.toFixed(1)} / ${s.S2.toFixed(3)}`, '°C / g kg⁻¹'], ['Polar sea T₁ / S₁', `${s.T1.toFixed(1)} / ${s.S1.toFixed(3)}`, '°C / g kg⁻¹'],
        ['Density contrast ρ₁ − ρ₂', sgn(drho(), 3), 'kg m⁻³'], ['Overturning q', sgn(qSv(), 2), 'Sv (positive: sinking in polar box)'],
        ['Total salt S₁ + S₂', (s.S1 + s.S2).toFixed(6), 'conserved'], ['Model time', s.year.toFixed(0), 'years'], ['Density effects', s.mode, ''],
      ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td style="text-align:left">${r[2]}</td></tr>`).join('');
      return `<h2>Chapter 5 in words and numbers</h2><p>Toy model after Stommel (1961). Cold polar water normally sinks and the surface flow runs poleward. Fresh water in the north weakens it; beyond a tipping point the circulation reverses and stays reversed until the fresh water is reduced well below the tipping value (hysteresis).</p>
        <table class="data"><caption>Current state</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col" style="text-align:left">Unit / note</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => ({ ...state(), q: q(), qSv: qSv(), HSv: s.HSv, E: E(), x: M.xOf(state(), BASE), mode: s.mode, wa: s.wa, wb: s.wb, year: s.year, salt: s.S1 + s.S2, sink: sinkBox(), dT: s.dT, playing: s.playing, particle0: three ? three.parts[0].u : null, qT: qT() }),
    api: {
      set(o) { if (o.HSv !== undefined) { s.HgoalSv = null; s.HSv = o.HSv; } if (o.E !== undefined) { s.HgoalSv = null; s.HSv = E_SV(o.E, s.dT); } if (o.dT !== undefined) s.dT = o.dT; if (o.mode) { setMode(o.mode); s.wa = o.mode === 'saline' ? 0 : 1; s.wb = o.mode === 'thermal' ? 0 : 1; } sync(); },
      run(years) { advance(years); sync(); },
      pause() { togglePlay(false); },
      analytic: () => M.steadyStates(E()).map((r) => ({ ...r, qSv: M.toSv(r.qRel * qT(), BASE) })),
    },
  };

  // close-ups show one box; the far box's label would sit under the story column, so it is hidden (values stay in the chips)
  function fly(k) { if (three) { three.userMoved = false; three.a2.visible = k !== 'polar'; three.a1.visible = k !== 'tropics'; app.fly(three.camera, three.controls, CAMS[k]); } }
}
