// Chapter 6 · Sea ice: bottom growth (05 Cryosphere slide 3) and free drift (slides 6–7). Toy model, labelled.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as I from '../science/seaice.js';
import { createArrow } from '../../models/arrow.js';
import { createStarfield } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';
import { lineChart } from '../render/chart.js';

export const meta = {
  id: 'sea-ice-floe', title: 'Sea-ice floe on the polar ocean',
  description: 'A white slab of sea ice floating in dark polar water, about nine tenths below the waterline; arrows show the heat conducted up through the ice, the wind, and the direction the floe drifts.',
  license: 'MIT, original procedural geometry',
};

const DAY = 86400;
const DAYS_PER_SECOND = 8;
const V = 0.9;                 // vertical exaggeration: 1 m of ice → 0.9 scene units (labelled)
const SUB = I.RHO_I / I.RHO_W; // fraction below the waterline
const LAT = 80;
const PLOT_DAYS = 240;
const sgn = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(d);
const CAMS = {
  side: { pos: [0.6, 1.0, 8.6], target: [0, -0.35, 0] },
  top: { pos: [0.4, 10.5, 3.2], target: [0, 0, 0] },
};
const FORCE_SCALE = 10; // scene units per N m⁻² for the force arrows
const angleDeg = (a, b) => (Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180) / Math.PI; // + = b left of a

export function createSeaIceScene(app) {
  const s = { h: 0.3, Ta: -20, TaGoal: null, day: 0, fdd: 0, wind: 6, windDir: 90, hemi: 'N', playing: true, seg: { t0: 0, h0: 0.3, Ta: -20 } };
  let three = null, dom = {}, plot = null, plotKey = '';

  const lat = () => (s.hemi === 'S' ? -LAT : LAT);
  const ua = () => [s.wind * Math.cos((s.windDir * Math.PI) / 180), s.wind * Math.sin((s.windDir * Math.PI) / 180)];
  const drift = () => I.freeDrift({ ua: ua(), uo: [0, 0], h: Math.max(s.h, 0.05), lat: lat() }).u;
  const angle = () => (s.wind > 0 ? angleDeg(ua(), drift()) : 0);
  const speed = () => Math.hypot(...drift());
  const rate = () => I.growthRate(Math.max(s.h, 0.01), s.Ta);            // m s⁻¹, bottom growth only
  const fc = () => (s.Ta < I.TF ? (I.KI * (I.TF - s.Ta)) / Math.max(s.h, 0.01) : 0); // W m⁻² conducted up
  const cmDay = () => (s.Ta < I.TF ? rate() * DAY * 100 : s.Ta > 0 ? -I.MELT_PER_K_DAY * s.Ta * 100 : 0);
  const side = () => (angle() < 0 ? 'right' : 'left');
  /** Forces per area on the drifting floe (N m⁻², [east, north]); with the air stress they sum to zero (slide 7, free drift). */
  function forces() {
    const u = drift(), r = [-u[0], -u[1]], sp = Math.hypot(r[0], r[1]);
    const th = Math.sign(lat()) * (I.THETA_DEG * Math.PI) / 180, c = Math.cos(th), sn = Math.sin(th);
    const m = I.RHO_I * Math.max(s.h, 0.05), f = 2 * 7.2921e-5 * Math.sin((lat() * Math.PI) / 180);
    return { drag: [I.RHO_W * I.CW * sp * (c * r[0] - sn * r[1]), I.RHO_W * I.CW * sp * (sn * r[0] + c * r[1])], cor: [m * f * u[1], -m * f * u[0]] };
  }

  function newSegment() { s.seg = { t0: s.day, h0: s.h, Ta: s.Ta }; }
  function advance(days) {
    s.h = I.step(s.h, s.Ta, days * DAY);
    s.fdd += Math.max(0, I.TF - s.Ta) * days;
    s.day += days;
  }

  // ------------------------------------------------------------------ 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060a);
    scene.add(createStarfield({ seed: 61, count: 420 }));
    scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x081220, 1.15));
    const dl = new THREE.DirectionalLight(0xffffff, 1.3); dl.position.set(-3, 6, 4); scene.add(dl);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    camera.position.fromArray(CAMS.side.pos);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false });
    controls.target.fromArray(CAMS.side.target);

    const sea = new THREE.Mesh(new THREE.BoxGeometry(9, 2.6, 6), new THREE.MeshStandardMaterial({ color: 0x0f3a5c, transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false }));
    sea.position.y = -1.3;
    const seaTop = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), new THREE.MeshStandardMaterial({ color: 0x1d5f8a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    seaTop.rotation.x = -Math.PI / 2;
    const floe = new THREE.Mesh(new THREE.BoxGeometry(3, 1, 2.2), new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.65, emissive: 0x8fb8d8, emissiveIntensity: 0.12 }));
    const freeze = new THREE.Mesh(new THREE.BoxGeometry(3.02, 0.05, 2.22), new THREE.MeshBasicMaterial({ color: 0x9fe3ff, transparent: true, opacity: 0 }));
    const heat = createArrow({ color: 0xffb347, radius: 0.05, headRadius: 0.14, headLength: 0.26, emissive: 0.7 });
    heat.group.rotation.z = Math.PI / 2; heat.group.position.set(-1.9, 0, 0.9);
    const windA = createArrow({ color: 0xdfe9f5, radius: 0.04, headRadius: 0.13, headLength: 0.26, emissive: 0.6 });
    windA.group.position.y = 1.6;
    const driftA = createArrow({ color: 0x7fe0ff, radius: 0.06, headRadius: 0.17, headLength: 0.3, emissive: 0.8 });
    // force diagram on the floe (top view): water drag and Coriolis force, same N m⁻² scale (FORCE_SCALE)
    const dragA = createArrow({ color: 0xff8a65, radius: 0.045, headRadius: 0.13, headLength: 0.24, emissive: 0.7 });
    const corA = createArrow({ color: 0xc49bff, radius: 0.045, headRadius: 0.13, headLength: 0.24, emissive: 0.7 });
    scene.add(sea, seaTop, floe, freeze, heat.group, windA.group, driftA.group, dragA.group, corA.group);
    const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); scene.add(o); return o; };
    const labels = createLabels(app.stage3d);
    const aThick = anchor(1.75, 0, 1.1), aAir = anchor(0, 1.15, 0), aRate = anchor(0, -1.6, 1.1);
    const aWind = new THREE.Object3D(), aDrift = new THREE.Object3D(), aHeat = new THREE.Object3D(), aDrag = new THREE.Object3D(), aCor = new THREE.Object3D(); scene.add(aWind, aDrift, aHeat, aDrag, aCor);
    const L = {
      heat: labels.add(aHeat, { text: '', cls: 'small key' }),
      thick: labels.add(aThick, { text: '', cls: 'key' }),
      air: labels.add(aAir, { text: '', cls: 'key' }),
      rate: labels.add(aRate, { text: '', cls: 'small key' }),
      wind: labels.add(aWind, { text: '', cls: 'small key' }),
      drift: labels.add(aDrift, { text: '', cls: 'key' }),
      drag: labels.add(aDrag, { text: '', cls: 'small key' }),
      cor: labels.add(aCor, { text: '', cls: 'small key' }),
    };
    three = { scene, camera, controls, floe, freeze, heat, windA, driftA, dragA, corA, aThick, aAir, aRate, aWind, aDrift, aHeat, aDrag, aCor, labels, L, view: 'side' };
    controls.addEventListener('start', () => { three.view = 'free'; });
  }

  function update3D() {
    if (!three) return;
    const { floe, freeze, heat, windA, driftA, aThick, aRate, aWind, aDrift, L } = three;
    const hh = Math.max(s.h, 1e-4) * V, top = (1 - SUB) * hh, bot = -SUB * hh;
    floe.scale.y = hh; floe.position.y = (top + bot) / 2; floe.visible = s.h > 0;
    freeze.position.y = bot - 0.03;
    freeze.material.opacity = s.Ta < I.TF ? Math.min(0.9, 0.25 + rate() * DAY * 100 * 0.25) : 0;
    heat.setLength(s.Ta < I.TF ? Math.min(2.4, 0.25 + fc() / 40) : 0);
    heat.group.position.y = bot;
    aThick.position.y = top; aRate.position.y = bot - 0.45;
    const u = ua(), d = drift();
    windA.group.rotation.y = Math.atan2(u[1], u[0]);
    windA.setLength(Math.min(3, s.wind * 0.2));
    driftA.group.rotation.y = Math.atan2(d[1], d[0]);
    driftA.setLength(Math.min(3.2, speed() * 14));
    driftA.group.position.y = top + 0.05;
    const tip = (len, ang, y) => [len * Math.cos(ang), y, -len * Math.sin(ang) + 0.7]; // arrow midpoint, nudged toward the viewer
    aWind.position.set(...tip(windA.length / 2, Math.atan2(u[1], u[0]), 1.6));
    aDrift.position.set(...tip(driftA.length / 2, Math.atan2(d[1], d[0]), top));
    const topView = three.view !== 'side';
    aWind.visible = aDrift.visible = topView; // drift story only from above
    three.aAir.visible = !topView; heat.group.visible = !topView && heat.length > 1e-4; // growth story only from the side
    three.aHeat.position.set(-1.9, bot + heat.length + 0.15, 0.9); three.aHeat.visible = heat.group.visible;
    L.heat.set(`heat conducted up <b>${fc().toFixed(0)} W m⁻²</b>`);
    windA.group.visible = topView && windA.length > 1e-4; driftA.group.visible = topView && driftA.length > 1e-4;
    const fz = forces();
    for (const [A, anc, F] of [[three.dragA, three.aDrag, fz.drag], [three.corA, three.aCor, fz.cor]]) {
      const mag = Math.hypot(F[0], F[1]), ang = Math.atan2(F[1], F[0]);
      A.setLength(s.wind > 0 ? Math.min(2.6, mag * FORCE_SCALE) : 0);
      A.group.rotation.y = ang; A.group.position.set(0, top + 0.12, 0);
      A.group.visible = topView && A.length > 1e-4;
      anc.position.set(...tip(A.length * 0.75, ang, top + 0.12)); anc.visible = A.group.visible;
    }
    L.drag.set(`water drag ${Math.hypot(...fz.drag).toFixed(3)} N m⁻² · holds the floe back`);
    L.cor.set(`Coriolis ${Math.hypot(...fz.cor).toFixed(3)} N m⁻² · turns it ${lat() > 0 ? 'right' : 'left'}`);
    L.thick.set(`Ice <b>${s.h.toFixed(2)} m</b> thick`);
    L.air.set(`Air <b>${s.Ta.toFixed(1)} °C</b>`);
    L.rate.set(s.Ta < I.TF ? `freezing at the base <b>${cmDay().toFixed(2)} cm/day</b>` : s.Ta > 0 ? `surface melting <b>${(-cmDay()).toFixed(1)} cm/day</b>` : 'no growth: air not below −1.8 °C');
    L.wind.set(`wind <b>${s.wind.toFixed(0)} m/s</b> · pushes the floe (${(I.RHO_A * I.CA * s.wind * s.wind).toFixed(3)} N m⁻²)`);
    L.drift.set(s.wind > 0 ? `drift <b>${speed().toFixed(2)} m/s</b> · ${Math.abs(angle()).toFixed(0)}° ${side()} of wind` : 'drift <b>0 m/s</b>');
  }

  // ------------------------------------------------------------------ plot: h(t) for the current air temperature, our own model
  function buildPlot(host) {
    dom.plotHost = host;
    const ts = Array.from({ length: 61 }, (_, i) => (PLOT_DAYS * i) / 60);
    const hs = ts.map((t) => I.step(s.seg.h0, s.seg.Ta, t * DAY));
    const top = Math.max(1, Math.ceil(Math.max(...hs, s.h) * 2) / 2);
    host.innerHTML = `<figcaption><b>Ice thickness</b> vs days at ${s.seg.Ta.toFixed(1)} °C <span class="tag model">model</span></figcaption><div id="si-chart"></div>
      <div class="keyline"><span><i></i>${s.seg.Ta < I.TF ? 'h ∝ √t (Stefan)' : s.seg.Ta > 0 ? 'melting' : 'no growth'}</span><span><i class="dot"></i>now</span></div>`;
    plot = lineChart(host.querySelector('#si-chart'), [{ x: ts, y: hs, cls: 'pub' }],
      { yTicks: [0, top / 2, top], xTicks: [0, 120, 240], yLabel: 'h (m) against days', ariaLabel: `Thickness over time at ${s.seg.Ta.toFixed(1)} °C air: ${s.seg.Ta < I.TF ? 'grows like the square root of time' : s.seg.Ta > 0 ? 'melts' : 'stays constant'}, from ${s.seg.h0.toFixed(2)} m.` });
    plotKey = `${s.seg.t0}|${s.seg.Ta}|${s.seg.h0}`;
    syncPlot();
  }
  function syncPlot() {
    if (!plot) return;
    if (plotKey !== `${s.seg.t0}|${s.seg.Ta}|${s.seg.h0}`) { buildPlot(dom.plotHost); return; }
    plot.setMarker(Math.min(PLOT_DAYS, s.day - s.seg.t0), s.h);
  }

  // ------------------------------------------------------------------ DOM
  function syncButtons() { dom.bar?.querySelectorAll('[data-hemi]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hemi === s.hemi))); }
  function sync() {
    update3D();
    if (s.day - s.seg.t0 > PLOT_DAYS) newSegment();
    syncPlot();
    if (!dom.Ta) { if (dom.fallback) drawFallback(); return; }
    if (document.activeElement !== dom.Ta) dom.Ta.value = String(s.Ta);
    dom.wind.value = String(s.wind); dom.dir.value = String(s.windDir);
    dom.Tav.textContent = `${s.Ta.toFixed(1)} °C`;
    dom.windv.textContent = `${s.wind.toFixed(0)} m/s`;
    const compass = ['east', 'north-east', 'north', 'north-west', 'west', 'south-west', 'south', 'south-east'][Math.round(s.windDir / 45) % 8];
    dom.dirv.textContent = `toward ${compass} · ${s.windDir.toFixed(0)}°`;
    dom.dir.setAttribute('aria-valuetext', `wind blowing toward the ${compass}, ${s.windDir} degrees counter-clockwise from east`);
    dom.day.textContent = `${Math.floor(s.day)}`;
    dom.Ta.setAttribute('aria-valuetext', `${s.Ta.toFixed(1)} degrees Celsius air temperature`);
    dom.wind.setAttribute('aria-valuetext', `${s.wind} metres per second wind`);
    dom.chips.innerHTML = `<span class="chip big">h<b>${s.h.toFixed(2)} m</b></span><span class="chip">growth<b>${sgn(cmDay(), 2)} cm/d</b></span>` +
      `<span class="chip">F<sub>c</sub><b>${fc().toFixed(0)} W m⁻²</b></span><span class="chip">FDD<b>${s.fdd.toFixed(0)} K·d</b></span><span class="chip">drift<b>${Math.abs(angle()).toFixed(0)}° ${side()}</b></span>`;
    if (dom.fallback) drawFallback();
  }

  function buildControls(bar) {
    dom.bar = bar;
    bar.innerHTML = `
      <div class="row">
        <button class="play" id="si-play" type="button" aria-label="Pause model time">❚❚</button>
        <div class="yearbox" aria-hidden="true"><div class="y" id="si-day">0</div><div class="s">model days</div></div>
        <div class="slider"><label for="si-Ta"><span>Air temperature T<sub>a</sub></span><b id="si-Tav"></b></label>
          <input id="si-Ta" type="range" min="-40" max="5" step="0.1" value="${s.Ta}"></div>
        <div class="slider"><label for="si-wind"><span>Wind speed</span><b id="si-windv"></b></label>
          <input id="si-wind" type="range" min="0" max="20" step="1" value="${s.wind}"></div>
      </div>
      <div class="row">
        <div class="slider"><label for="si-dir"><span>Wind direction</span><b id="si-dirv"></b></label>
          <input id="si-dir" type="range" min="0" max="355" step="5" value="${s.windDir}"></div>
        <div class="pill-row" id="si-hemi" role="group" aria-label="Hemisphere">
          <button class="choice" type="button" data-hemi="N" aria-pressed="true">North 80°</button>
          <button class="choice" type="button" data-hemi="S" aria-pressed="false">South 80°</button></div>
        <div class="readouts" id="si-chips"></div>
      </div>`;
    Object.assign(dom, { Ta: bar.querySelector('#si-Ta'), Tav: bar.querySelector('#si-Tav'), wind: bar.querySelector('#si-wind'), windv: bar.querySelector('#si-windv'), dir: bar.querySelector('#si-dir'), dirv: bar.querySelector('#si-dirv'), day: bar.querySelector('#si-day'), chips: bar.querySelector('#si-chips'), play: bar.querySelector('#si-play') });
    dom.Ta.addEventListener('input', () => { s.TaGoal = null; s.Ta = Number(dom.Ta.value); newSegment(); sync(); });
    dom.wind.addEventListener('input', () => { s.wind = Number(dom.wind.value); sync(); });
    dom.dir.addEventListener('input', () => { s.windDir = Number(dom.dir.value); sync(); });
    bar.querySelectorAll('[data-hemi]').forEach((b) => b.addEventListener('click', () => setHemi(b.dataset.hemi)));
    dom.play.addEventListener('click', () => togglePlay());
    syncButtons(); togglePlay(s.playing); sync();
  }
  function setHemi(h) { s.hemi = h; syncButtons(); app.announce(h === 'S' ? 'Southern Hemisphere: drift turns left of the wind.' : 'Northern Hemisphere: drift turns right of the wind.'); sync(); }
  function togglePlay(force) {
    s.playing = force ?? !s.playing;
    if (dom.play) { dom.play.textContent = s.playing ? '❚❚' : '▶'; dom.play.setAttribute('aria-label', s.playing ? 'Pause model time' : 'Run model time'); }
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const hpx = Math.max(2, Math.min(90, s.h * 40)), d = drift(), u = ua();
    const ax = (v, k) => `${200 + v[0] * k} ${150 - v[1] * k}`;
    host.innerHTML = `<svg viewBox="0 0 400 240" width="520" role="img" aria-label="Sea ice floe ${s.h.toFixed(2)} m thick in ${s.Ta.toFixed(1)} degree air, ${s.Ta < I.TF ? `growing ${cmDay().toFixed(2)} cm per day` : s.Ta > 0 ? 'melting' : 'not growing'}. Wind ${s.wind} m/s; the ice drifts ${speed().toFixed(2)} m/s, ${Math.abs(angle()).toFixed(0)} degrees ${side()} of the wind (${s.hemi === 'S' ? 'Southern' : 'Northern'} Hemisphere).">
      <defs><marker id="sia" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#efe9df"/></marker></defs>
      <rect width="400" height="240" rx="14" fill="#04060a"/><rect x="0" y="60" width="160" height="180" fill="#0f3a5c"/>
      <rect x="30" y="${60 - hpx * (1 - SUB)}" width="100" height="${hpx}" fill="#eef6ff"/>
      <text x="80" y="40" fill="#efe9df" font-size="12" text-anchor="middle">${s.h.toFixed(2)} m · ${s.Ta.toFixed(1)} °C</text>
      <path d="M200 150 L${ax(u, 6)}" stroke="#a9a49a" stroke-width="3" marker-end="url(#sia)"/>
      <path d="M200 150 L${ax(d, 400)}" stroke="#7fe0ff" stroke-width="4" marker-end="url(#sia)"/>
      <text x="300" y="225" fill="#a9a49a" font-size="12" text-anchor="middle">drift ${Math.abs(angle()).toFixed(0)}° ${side()} of wind</text>
    </svg>`;
  }

  return {
    id: 'seaice', num: 6, label: 'Sea ice', color: 'var(--ice)',
    modelMeta: [meta],
    buildControls, buildPlot,
    sources: () => `<ul class="small"><li>Bottom growth ḣ = −k<sub>i</sub>(T<sub>a</sub> − T<sub>f</sub>)/(L<sub>f</sub>ρ<sub>i</sub>h), T<sub>f</sub> = −1.8 °C: lecture 05 Cryosphere, slide 3. Assumed k<sub>i</sub> = ${I.KI} W m⁻¹ K⁻¹, ρ<sub>i</sub> = ${I.RHO_I} kg m⁻³, L<sub>f</sub> = 3.34×10⁵ J kg⁻¹; snow and ocean heat flux ignored.</li><li>Melt above 0 °C uses an illustrative ${I.MELT_PER_K_DAY * 100} cm day⁻¹ K⁻¹ factor (not from the lecture; real melt is mostly radiative).</li><li>Free drift (∇·σ = 0) from the slide-7 balance with drag laws of slide 6: C<sub>a</sub> = ${I.CA}, C<sub>w</sub> = ${I.CW}, ρ<sub>w</sub> = ${I.RHO_W} kg m⁻³; assumed ρ<sub>a</sub> = ${I.RHO_A} kg m⁻³, turning angle θ = ${I.THETA_DEG}° (slide range 0–34°), ocean at rest, latitude ±${LAT}°.</li><li>Thickness drawn ×${V} vertical scale; floe sits ${(SUB * 100).toFixed(0)} % below the waterline (ρ<sub>i</sub>/ρ<sub>w</sub>).</li></ul>`,
    chainValues: () => [`${s.Ta.toFixed(1)} °C`, `${fc().toFixed(0)} W m⁻²`, `${sgn(cmDay(), 2)} cm/d`, `${s.h.toFixed(2)} m`, `${speed().toFixed(2)} m/s · ${Math.abs(angle()).toFixed(0)}° ${side()}`],
    applyBeat(id) {
      const goTa = (T) => { s.TaGoal = T; };
      if (id === '_open' || id === 'freeze') { goTa(-20); s.hemi = 'N'; fly('side'); }
      else if (id === 'thick') { goTa(-20); fly('side'); }
      else if (id === 'melt') { goTa(2); fly('side'); }
      else if (id === 'drift') { goTa(-5); s.hemi = 'N'; s.wind = 10; s.windDir = 90; fly('top'); }
      else if (id === 'south') { goTa(-5); s.hemi = 'S'; s.wind = 10; s.windDir = 90; fly('top'); }
      syncButtons(); togglePlay(true); sync();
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
      if (s.TaGoal !== null) {
        const d = s.TaGoal - s.Ta, r = 30 * dt;
        s.Ta = app.reducedMotion || Math.abs(d) <= r ? s.TaGoal : s.Ta + Math.sign(d) * r;
        if (s.Ta === s.TaGoal) { s.TaGoal = null; newSegment(); } // new plot curve once the air temperature settles
      }
      if (s.playing) advance(dt * DAYS_PER_SECOND);
      if (dom.Ta) sync(); else update3D();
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
      Object.assign(s, { h: 0.3, Ta: -20, TaGoal: null, day: 0, fdd: 0, wind: 6, windDir: 90, hemi: 'N' });
      newSegment(); togglePlay(true); syncButtons(); fly('side'); sync();
      app.announce('Sea ice reset: 30 cm floe in −20 °C air.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { s.TaGoal = null; s.Ta = Math.max(-40, Math.min(5, s.Ta + (e.key === 'ArrowRight' ? 1 : -1))); newSegment(); sync(); return true; }
      if (e.key === ' ') { togglePlay(); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const rows = [
        ['Air temperature T_a', s.Ta.toFixed(1), '°C (sea water freezes at −1.8 °C)'], ['Ice thickness', s.h.toFixed(3), 'm'],
        ['Growth rate (bottom)', (rate() * DAY * 100).toFixed(3), 'cm per day'], ['Conducted heat F_c', fc().toFixed(1), 'W m⁻²'],
        ['Freezing-degree days', s.fdd.toFixed(1), 'K·day since thickness was set'], ['Wind', `${s.wind} m/s toward ${s.windDir}°`, ''],
        ['Drift speed', speed().toFixed(3), 'm/s (free drift)'], ['Drift direction', `${Math.abs(angle()).toFixed(1)}° ${side()} of the wind`, s.hemi === 'S' ? 'Southern Hemisphere' : 'Northern Hemisphere'],
        ['Model time', s.day.toFixed(0), 'days'],
      ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td style="text-align:left">${r[2]}</td></tr>`).join('');
      return `<h2>Chapter 6 in words and numbers</h2><p>Toy model. Cold air draws heat up through the ice, and sea water freezes onto its base; thick ice insulates, so growth slows and thickness rises like the square root of time. Wind pushes the floe and water drag resists; Earth’s rotation turns the drift right of the wind in the north and left in the south.</p>
        <table class="data"><caption>Current state</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col" style="text-align:left">Unit / note</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => ({ forces: forces(), h: s.h, Ta: s.Ta, day: s.day, fdd: s.fdd, rate: rate(), cmDay: cmDay(), fc: fc(), wind: ua(), u: drift(), speed: speed(), angle: angle(), hemi: s.hemi, lat: lat(), playing: s.playing, floeScale: three ? three.floe.scale.y / V : null }),
    api: {
      set(o) {
        if (o.Ta !== undefined) { s.TaGoal = null; s.Ta = o.Ta; }
        if (o.h !== undefined) { s.h = o.h; s.fdd = 0; }
        if (o.wind !== undefined) s.wind = o.wind;
        if (o.windDir !== undefined) s.windDir = o.windDir;
        if (o.hemi) s.hemi = o.hemi;
        newSegment(); syncButtons(); sync();
      },
      run(days) { advance(days); sync(); },
      pause() { togglePlay(false); },
    },
  };

  // side views explain growth (drift labels hidden to keep them clear of the chain); the top view explains drift
  function fly(k) { if (three) { three.view = k; app.fly(three.camera, three.controls, CAMS[k]); } }
}
