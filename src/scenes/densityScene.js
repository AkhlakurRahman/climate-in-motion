// Chapter 4 · Seawater density lab: a parcel in a stratified column sinks or rises to its neutral depth.
// Linear equation of state (lecture 03 Ocean, slide 1). Toy model, labelled.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as D from '../science/density.js';
import { createWaterColumn, createParcel, meta as columnMeta } from '../../models/waterColumn.js';
import { createArrow } from '../../models/arrow.js';
import { createStarfield } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';
import { profileChart } from '../render/profile.js';

const H = 5.6;                                   // scene units for 0…ZMAX
const Y = (z) => H / 2 - (z / D.ZMAX) * H;
const SURF = D.ambient(0);
const SIG_TOP = D.ambientSigma(0), SIG_BOT = D.ambientSigma(D.ZMAX);
const sgn = (x, d = 2) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(d);
const lerpHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), Math.max(0, Math.min(1, t)));
const tempColour = (T) => lerpHex(0x4aa8ff, 0xff7a4d, (T + 2) / 32);
const CAMS = {
  column: { pos: [5.2, 1.2, 8.6], target: [0, 0, 0] },
  side: { pos: [8.6, -0.6, 2.4], target: [0, -0.4, 0] },
};

export function createDensityScene(app) {
  const s = { T: SURF.T, S: SURF.S, z: 0, Tgoal: null, Sgoal: null, w: 0, t: 0, camKey: 'column' };
  let three = null, dom = {}, plot = null, lastInput = 0;

  const rho = () => D.density(s.T, s.S, s.z);
  const rhoWater = () => D.ambientDensity(s.z);
  const drho = () => rho() - rhoWater();
  const neutral = () => D.neutralDepth(s.T, s.S);
  const state = () => (Math.abs(s.z - neutral()) < 0.5 ? 'at rest' : s.z < neutral() ? 'sinking' : 'rising');

  function step(dt) {
    let changed = false;
    for (const [k, g] of [['T', 'Tgoal'], ['S', 'Sgoal']]) {
      if (s[g] === null) continue;
      const rate = k === 'T' ? 9 : 0.9; // per second, eased continuous change
      const d = s[g] - s[k];
      if (app.reducedMotion || Math.abs(d) <= rate * dt) { s[k] = s[g]; s[g] = null; } else s[k] += Math.sign(d) * rate * dt;
      changed = true;
    }
    const z0 = s.z;
    for (let i = 0; i < 4; i++) s.z = D.stepParcel(s.z, s.T, s.S, dt / 4);
    s.w = dt > 0 ? (s.z - z0) / dt : 0;
    s.t += dt;
    return changed || Math.abs(s.z - z0) > 1e-6;
  }

  // ------------------------------------------------------------------ 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060a);
    scene.add(createStarfield({ seed: 21, count: 500 }));
    scene.add(new THREE.HemisphereLight(0xcfefff, 0x081428, 1.0));
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    camera.position.fromArray(CAMS.column.pos);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false });
    controls.target.fromArray(CAMS.column.target);
    controls.listenToKeyEvents?.(app.renderer.domElement);
    const column = createWaterColumn({ height: H, colourAt: (t) => `#${lerpHex(0x58c9e8, 0x0a1f4a, Math.pow((D.ambientSigma(t * D.ZMAX) - SIG_TOP) / (SIG_BOT - SIG_TOP), 0.8)).getHexString()}` });
    scene.add(column.group);
    const parcel = createParcel(); scene.add(parcel.group);
    const arrow = createArrow({ color: 0xffffff, radius: 0.025, headRadius: 0.07, headLength: 0.14, emissive: 0.8 });
    scene.add(arrow.group);
    const labels = createLabels(app.stage3d);
    const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); scene.add(o); return o; };
    const L = {
      parcel: labels.add(parcel.group, { text: '', cls: 'key', offset: [0, 0.45, 0] }),
      water: labels.add(parcel.group, { text: '', cls: 'small key', offset: [1.55, -0.1, 0] }),
      move: labels.add(arrow.group, { text: '', cls: 'small key', offset: [1.0, 0, 0] }),
      neutral: labels.add(column.neutral, { text: '', cls: 'key', offset: [-1.7, 0.05, 1.1] }),
    };
    for (const z of [0, 1000, 2000, 3000]) labels.add(anchor(1.25, Y(z), 1.25), { text: `${z} m`, cls: 'small' });
    labels.add(anchor(-1.2, Y(0) + 0.25, -1.1), { text: 'warm, light surface water', cls: 'small' });
    labels.add(anchor(-1.2, Y(D.ZMAX) - 0.05, -1.1), { text: 'cold, dense deep water', cls: 'small' });
    three = { scene, camera, controls, column, parcel, arrow, labels, L, userMoved: false };
    controls.addEventListener('start', () => { three.userMoved = true; });
  }

  function camPreset(k) {
    if (k === 'follow') { const y = Y(s.z); return { pos: [5.0, y + 1.2, 7.0], target: [0, y, 0] }; }
    return CAMS[k] ?? CAMS.column;
  }
  function flyTo(k) { s.camKey = k; if (three) { three.userMoved = false; app.fly(three.camera, three.controls, camPreset(k)); } }

  function update3D() {
    if (!three) return;
    const { parcel, arrow, column, L } = three;
    parcel.group.position.set(0, Y(s.z), 0);
    parcel.setColour(tempColour(s.T));
    column.neutral.position.y = Y(neutral());
    const spd = Math.abs(s.w);
    arrow.setLength(spd > 1 ? Math.min(0.9, 0.15 + spd / 300) : 0);
    arrow.group.position.set(0, Y(s.z) + (s.w > 0 ? -0.28 : 0.28), 0);
    arrow.group.rotation.z = s.w > 0 ? -Math.PI / 2 : Math.PI / 2;
    L.parcel.set(`ρ <b>${rho().toFixed(2)}</b> · ${s.T.toFixed(1)} °C · ${s.S.toFixed(1)} g/kg`);
    L.water.set(`water here ${rhoWater().toFixed(2)} kg m⁻³`);
    L.neutral.set(`neutral depth <b>${neutral().toFixed(0)} m</b>`);
    L.move.set(s.w > 0 ? `↓ sinks: denser by ${Math.abs(drho()).toFixed(2)}` : `↑ rises: lighter by ${Math.abs(drho()).toFixed(2)}`);
  }

  // ------------------------------------------------------------------ DOM
  function sync() {
    update3D();
    const n = neutral();
    plot?.setState({ x: D.RHO0 + D.sigma(s.T, s.S), z: s.z, neutral: n });
    if (!dom.T) { if (dom.fallback) drawFallback(); return; }
    dom.T.value = String(s.T); dom.S.value = String(s.S);
    if (performance.now() - lastInput > 400) dom.z.value = String(Math.round(s.z));
    dom.Tv.textContent = `${s.T.toFixed(1)} °C`;
    dom.Sv.textContent = `${s.S.toFixed(1)} g kg⁻¹`;
    dom.zv.textContent = `${s.z.toFixed(0)} m · p ≈ ${(D.pressure(s.z) / 1e6).toFixed(1)} MPa`;
    dom.T.setAttribute('aria-valuetext', `${s.T.toFixed(1)} degrees Celsius`);
    dom.S.setAttribute('aria-valuetext', `${s.S.toFixed(1)} grams of salt per kilogram`);
    dom.z.setAttribute('aria-valuetext', `parcel at ${s.z.toFixed(0)} metres`);
    dom.chips.innerHTML =
      `<span class="chip big">Parcel ρ<b>${rho().toFixed(2)}</b></span>` +
      `<span class="chip">Water ρ here<b>${rhoWater().toFixed(2)}</b></span>` +
      `<span class="chip big">Δρ<b>${sgn(drho())}</b></span>` +
      `<span class="chip">Neutral depth<b>${n.toFixed(0)} m</b></span>` +
      `<span class="chip">Parcel<b>${state()}</b></span>`;
    if (dom.fallback) drawFallback();
  }

  function set(o) {
    if (o.T !== undefined) { s.T = Math.max(D.RANGES.T[0], Math.min(D.RANGES.T[1], o.T)); s.Tgoal = null; }
    if (o.S !== undefined) { s.S = Math.max(D.RANGES.S[0], Math.min(D.RANGES.S[1], o.S)); s.Sgoal = null; }
    if (o.z !== undefined) s.z = Math.max(0, Math.min(D.ZMAX, o.z));
    sync();
  }

  function buildControls(bar) {
    bar.innerHTML = `
      <div class="row">
        <div class="slider"><label for="d-T"><span>Temperature T <span class="tag model">model</span></span><b id="d-Tv"></b></label>
          <input id="d-T" type="range" min="${D.RANGES.T[0]}" max="${D.RANGES.T[1]}" step="0.5" value="${s.T}"></div>
        <div class="slider"><label for="d-S"><span>Salinity S</span><b id="d-Sv"></b></label>
          <input id="d-S" type="range" min="${D.RANGES.S[0]}" max="${D.RANGES.S[1]}" step="0.1" value="${s.S}"></div>
        <div class="slider"><label for="d-z"><span>Parcel depth (drag to release)</span><b id="d-zv"></b></label>
          <input id="d-z" type="range" min="0" max="${D.ZMAX}" step="50" value="${s.z}"></div>
      </div>
      <div class="row">
        <div class="pill-row" role="group" aria-label="Water types">
          <button class="choice" type="button" data-ts="${SURF.T.toFixed(1)},${SURF.S.toFixed(1)}">Warm surface</button>
          <button class="choice" type="button" data-ts="-1.5,34.9">Polar winter</button>
          <button class="choice" type="button" data-ts="0,33">Meltwater</button>
          <button class="choice" type="button" data-drop="1">Release at surface</button>
        </div>
        <div class="readouts" id="d-chips"></div>
      </div>`;
    Object.assign(dom, { T: bar.querySelector('#d-T'), S: bar.querySelector('#d-S'), z: bar.querySelector('#d-z'), Tv: bar.querySelector('#d-Tv'), Sv: bar.querySelector('#d-Sv'), zv: bar.querySelector('#d-zv'), chips: bar.querySelector('#d-chips') });
    dom.T.addEventListener('input', () => set({ T: Number(dom.T.value) }));
    dom.S.addEventListener('input', () => set({ S: Number(dom.S.value) }));
    dom.z.addEventListener('input', () => { lastInput = performance.now(); set({ z: Number(dom.z.value) }); });
    bar.querySelectorAll('[data-ts]').forEach((b) => b.addEventListener('click', () => { const [T, S] = b.dataset.ts.split(',').map(Number); s.Tgoal = T; s.Sgoal = S; app.announce(`${b.textContent}: ${T} degrees, salinity ${S}. Neutral depth ${D.neutralDepth(T, S).toFixed(0)} metres.`); }));
    bar.querySelector('[data-drop]').addEventListener('click', () => set({ z: 0 }));
    sync();
  }

  function buildPlot(host) {
    const zs = Array.from({ length: 61 }, (_, i) => i * 50);
    host.innerHTML = `<figcaption><b>Density of the water</b> vs depth <span class="tag model">model</span></figcaption><div id="d-chart"></div>
      <div class="keyline"><span><i></i>surrounding water</span><span><i class="pipe"></i>parcel</span><span><i class="dot"></i>parcel now</span></div>`;
    plot = profileChart(host.querySelector('#d-chart'), {
      xs: zs.map((z) => D.RHO0 + D.ambientSigma(z)), zs, xRange: [1022, 1032], zMax: D.ZMAX,
      xTicks: [1024, 1026, 1028, 1030], zTicks: [0, 1000, 2000, 3000], xLabel: 'potential density, kg m⁻³',
      ariaLabel: 'Potential density of the surrounding water increases with depth from about 1025.8 at the surface to 1028.3 kg per cubic metre at 3000 m; the parcel settles where its own density crosses this curve.',
    });
    sync();
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const yy = (z) => 30 + (z / D.ZMAX) * 300;
    const n = neutral();
    host.innerHTML = `<svg viewBox="0 0 360 360" width="420" role="img" aria-label="Side view of the water column: parcel at ${s.z.toFixed(0)} metres, density ${rho().toFixed(2)} kilograms per cubic metre, ${state()}; neutral depth ${n.toFixed(0)} metres.">
      <defs><linearGradient id="dg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#58c9e8"/><stop offset="1" stop-color="#0a1f4a"/></linearGradient></defs>
      <rect width="360" height="360" rx="14" fill="#04060a"/>
      <rect x="120" y="30" width="120" height="300" fill="url(#dg)" opacity=".8"/>
      <line x1="110" x2="250" y1="${yy(n)}" y2="${yy(n)}" stroke="#7fb6ff" stroke-dasharray="6 4"/>
      <text x="255" y="${yy(n) + 4}" fill="#7fb6ff" font-size="11">neutral ${n.toFixed(0)} m</text>
      <circle cx="180" cy="${yy(s.z)}" r="10" fill="#${tempColour(s.T).getHexString()}"/>
      <text x="10" y="${yy(s.z) + 4}" fill="#efe9df" font-size="11">ρ ${rho().toFixed(2)}</text>
      ${[0, 1000, 2000, 3000].map((z) => `<text x="248" y="${yy(z) + 4}" fill="#a9a49a" font-size="10">${z} m</text>`).join('')}
    </svg>`;
  }

  return {
    id: 'density', num: 4, label: 'Seawater density', color: 'var(--density)',
    modelMeta: [columnMeta],
    buildControls, buildPlot,
    sources: () => `<ul class="small"><li>Equation of state ρ = ρ(T, S, p) and range 1000–1040 kg m⁻³: lecture 03 Ocean, slide 1.</li><li>Linear coefficients α = ${D.ALPHA} K⁻¹, β = ${D.BETA} (g/kg)⁻¹, γ = ${D.GAMMA} Pa⁻¹ about ρ₀ = ${D.RHO0} kg m⁻³, T₀ = ${D.T0} °C, S₀ = ${D.S0} g/kg: typical textbook values (e.g. Vallis 2017); real seawater is non-linear (colder water is less sensitive to T).</li><li>The surrounding column (surface ${SURF.T.toFixed(0)} °C, deep ≈ 1 °C) is an illustrative mid-latitude profile, not a measured station. Sinking speed is animation only.</li></ul>`,
    chainValues: () => [`${s.T.toFixed(1)} °C · ${s.S.toFixed(1)} · ${s.z.toFixed(0)} m`, `${rho().toFixed(2)} kg m⁻³`, `${sgn(drho())} kg m⁻³`, state(), `${neutral().toFixed(0)} m`],
    applyBeat(id) {
      if (id === '_open' || id === 'parcel') { s.Tgoal = SURF.T; s.Sgoal = SURF.S; if (id === 'parcel') s.z = Math.min(s.z, 0); flyTo('column'); }
      else if (id === 'cool') { s.Tgoal = 4; s.Sgoal = SURF.S; if (s.z > D.neutralDepth(4, SURF.S)) s.z = 0; flyTo('follow'); }
      else if (id === 'salt') { if (s.T > 6) s.Tgoal = 4; s.Sgoal = 36; flyTo('follow'); }
      else if (id === 'pressure') flyTo('side');
      else if (id === 'neutral') flyTo('column');
      sync();
    },
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        three.controls.enabled = true; three.labels.show(true);
        app.renderer.domElement.setAttribute('aria-label', columnMeta.description);
      }
      sync();
    },
    deactivate() { if (three) { three.controls.enabled = false; three.labels.show(false); } },
    render(dt) {
      if (step(dt)) sync();
      if (!three) return;
      if (s.camKey === 'follow' && !app.flying() && !three.userMoved) {
        const p = camPreset('follow'), k = app.reducedMotion ? 1 : Math.min(1, dt * 2.5);
        three.camera.position.y += (p.pos[1] - three.camera.position.y) * k;
        three.controls.target.y += (p.target[1] - three.controls.target.y) * k;
      }
      three.controls.update();
      app.renderer.render(three.scene, three.camera);
      three.labels.update(three.camera, app.renderer.domElement);
    },
    resize(w, h) {
      if (!three) return;
      three.camera.aspect = w / h; three.camera.fov = w < 700 ? 50 : 36;
      app.frame(three.camera, w, h);
    },
    reset() {
      Object.assign(s, { T: SURF.T, S: SURF.S, z: 0, Tgoal: null, Sgoal: null, w: 0 });
      flyTo('column'); sync();
      app.announce('Density lab reset: warm surface water at the surface.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { set({ T: s.T + (e.key === 'ArrowRight' ? 1 : -1) }); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const rows = [
        ['Temperature T', s.T.toFixed(1), '°C'], ['Salinity S', s.S.toFixed(1), 'g kg⁻¹'], ['Parcel depth', s.z.toFixed(0), 'm'],
        ['Pressure p = ρ₀ g z', (D.pressure(s.z) / 1e6).toFixed(2), 'MPa'], ['Parcel density ρ(T, S, p)', rho().toFixed(2), 'kg m⁻³'],
        ['Surrounding water density at this depth', rhoWater().toFixed(2), 'kg m⁻³'], ['Difference Δρ (positive = sinks)', sgn(drho()), 'kg m⁻³'],
        ['Neutral depth', neutral().toFixed(0), 'm'], ['Parcel', state(), ''],
      ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
      return `<h2>Chapter 4 in words and numbers</h2><p>Toy model. A parcel of seawater sinks when it is denser than the water around it and rises when it is lighter, until it reaches its neutral depth. Colder or saltier water is denser. Pressure makes all deep water denser by the same amount, so it does not decide whether the parcel sinks.</p>
        <table class="data"><caption>Current state</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col">Unit</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => ({ T: s.T, S: s.S, z: s.z, rho: rho(), rhoWater: rhoWater(), drho: drho(), neutral: neutral(), state: state(), w: s.w, camKey: s.camKey, parcelY: three?.parcel.group.position.y ?? null, labelOK: !!three }),
    api: {
      set,
      settle() { for (let i = 0; i < 20000 && state() !== 'at rest'; i++) { s.Tgoal = null; s.Sgoal = null; s.z = D.stepParcel(s.z, s.T, s.S, 0.05); } sync(); },
    },
  };
}
