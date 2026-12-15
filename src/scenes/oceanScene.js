// Scene 3 · Wind-driven Ekman layer: rotating current arrows and net transport 90° to the wind.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as K from '../science/ekman.js';
import { createOceanColumn, meta as oceanMeta } from '../../models/oceanColumn.js';
import { createArrow, meta as arrowMeta } from '../../models/arrow.js';
import { createStarfield, mulberry32 } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';

const ZMAX = 150;                 // m shown
const DEPTHS = Array.from({ length: 15 }, (_, i) => i * 10);
const REF = { speed: 10, lat: 45 };
const tauRef = K.windStress(REF.speed, 90);
const V_REF = Math.hypot(...Object.values(K.velocity(tauRef, REF.lat, 0)));
const M_REF = Math.hypot(...Object.values(K.transport(tauRef, REF.lat)));
const compass = (deg) => ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
const bearingOf = (v) => (((90 - (Math.atan2(v.y, v.x) * 180) / Math.PI) % 360) + 360) % 360;

export function createOceanScene(app) {
  const s = { lat: 45, speed: 10, dir: 90 };
  let three = null, dom = {}, t = 0;

  function model() {
    const tau = K.windStress(s.speed, s.dir);
    const valid = K.isValidLatitude(s.lat);
    const out = { lat: s.lat, speed: s.speed, dir: s.dir, tau, tauMag: Math.hypot(tau.x, tau.y), valid, f: K.coriolis(s.lat) };
    if (!valid) return { ...out, M: null, levels: [], D: null };
    const M = K.transport(tau, s.lat);
    const levels = K.profile(tau, s.lat, DEPTHS);
    const D = K.decayDepth(s.lat);
    const Mmag = Math.hypot(M.x, M.y);
    return { ...out, M, Mmag, levels, D, De: Math.PI * D, transportRel: Mmag ? K.relAngleDeg(M, tau) : 0, surfaceRel: levels[0].relAngle, side: s.lat > 0 ? 'right' : 'left' };
  }

  // ------------------------------------------------------------------ 3D
  const Y = (z) => -(z / ZMAX) * 4.6;
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080f);
    scene.fog = new THREE.Fog(0x05080f, 14, 30);
    scene.add(createStarfield({ seed: 11, count: 900 }));
    scene.add(new THREE.HemisphereLight(0xbfefff, 0x0a1830, 1.1));
    const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(3, 6, 4); scene.add(dl);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 100);
    camera.position.set(8.2, 5.0, 11.0);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 4; controls.maxDistance = 16;
    controls.target.set(0, -2.0, 0); controls.maxPolarAngle = Math.PI * 0.62;
    controls.listenToKeyEvents?.(app.renderer.domElement);
    const column = createOceanColumn();
    column.setRings([50, 100].map(Y));
    scene.add(column.group);

    const winds = [-0.9, 0, 0.9].map(() => { const a = createArrow({ color: 0xf2f7ff, radius: 0.03, headRadius: 0.09 }); scene.add(a.group); return a; });
    const currents = DEPTHS.map((z, i) => {
      const hue = new THREE.Color().setHSL(0.48 + 0.1 * (i / DEPTHS.length), 0.75, 0.62 - 0.25 * (i / DEPTHS.length));
      const a = createArrow({ color: hue, radius: 0.03, headRadius: 0.08, headLength: 0.16, emissive: 0.6 });
      a.group.position.set(0, Y(z), 0); scene.add(a.group); return a;
    });
    const transportArrow = createArrow({ color: 0xffb627, radius: 0.09, headRadius: 0.24, headLength: 0.4, emissive: 0.9 });
    scene.add(transportArrow.group);
    const spiralGeo = new THREE.BufferGeometry();
    spiralGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DEPTHS.length * 3), 3));
    const spiral = new THREE.Line(spiralGeo, new THREE.LineBasicMaterial({ color: 0x9ff3ff, transparent: true, opacity: 0.55 }));
    scene.add(spiral);
    // drifting tracer particles, one small cloud per level (decorative, frozen in reduced motion)
    const rnd = mulberry32(5), P = DEPTHS.length * 8;
    const pArr = new Float32Array(P * 3);
    const seeds = Array.from({ length: P }, (_, i) => ({ level: Math.floor(i / 8), x: (rnd() - 0.5) * 3.2, zz: (rnd() - 0.5) * 3.2 }));
    const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    const tracers = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: 0xd8fbff, size: 0.05, transparent: true, opacity: 0.7, depthWrite: false }));
    scene.add(tracers);

    const anchors = {}; const mk = (name, x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); scene.add(o); anchors[name] = o; return o; };
    mk('N', 0, 0.05, -1.95); mk('E', 1.95, 0.05, 0); mk('S', 0, 0.05, 1.95); mk('W', -1.95, 0.05, 0);
    mk('d0', 1.7, Y(0), 1.7); mk('d50', 1.7, Y(50), 1.7); mk('d100', 1.7, Y(100), 1.7); mk('d150', 1.7, Y(150), 1.7);
    const labels = createLabels(app.stage3d);
    const L = {
      wind: labels.add(winds[1].group, { text: 'wind', offset: [0, 0.35, 0] }),
      surface: labels.add(currents[0].group, { text: '', cls: 'small', offset: [0, 0.25, 0] }),
      transport: labels.add(transportArrow.group, { text: '', offset: [0, -0.35, 0] }),
      warn: labels.add(anchors.d50, { text: 'Equator: f ≈ 0, no Ekman balance', offset: [-1.7, 0, -1.7] }),
    };
    for (const k of ['N', 'E', 'S', 'W']) labels.add(anchors[k], { text: k, cls: 'small' });
    for (const k of ['d0', 'd50', 'd100', 'd150']) labels.add(anchors[k], { text: `${k.slice(1)} m`, cls: 'small' });
    three = { scene, camera, controls, column, winds, currents, transportArrow, spiral, tracers, seeds, labels, L, home: { pos: camera.position.clone(), target: controls.target.clone() }, userMoved: false };
    controls.addEventListener('start', () => { three.userMoved = true; });
  }

  const setDir = (obj, v) => { obj.rotation.set(0, Math.atan2(v.y, v.x), 0); }; // +x east, −z north

  function update3D() {
    if (!three) return;
    const m = model();
    const wb = (s.dir * Math.PI) / 180, wv = { x: Math.sin(wb), y: Math.cos(wb) };
    const perp = { x: -wv.y, y: wv.x };
    const wl = Math.min(2.2, 0.4 + s.speed * 0.09);
    three.winds.forEach((a, i) => {
      const off = (i - 1) * 0.9;
      a.setLength(s.speed > 0 ? wl : 0);
      a.group.position.set(-wv.x * wl / 2 + perp.x * off, 0.55, -(-wv.y * wl / 2 + perp.y * off));
      setDir(a.group, wv);
    });
    const tips = three.spiral.geometry.attributes.position;
    three.currents.forEach((a, i) => {
      const lv = m.levels[i];
      if (!lv) { a.setLength(0); tips.setXYZ(i, 0, Y(DEPTHS[i]), 0); return; }
      const len = Math.min(1.7, (lv.speed / V_REF) * 1.25);
      a.setLength(len); setDir(a.group, lv);
      const ux = lv.speed ? lv.x / lv.speed : 0, uy = lv.speed ? lv.y / lv.speed : 0;
      tips.setXYZ(i, ux * len, Y(DEPTHS[i]), -uy * len);
    });
    tips.needsUpdate = true;
    three.spiral.visible = m.valid && s.speed > 0;
    if (m.valid && m.Mmag > 0) {
      const len = Math.min(2.6, (m.Mmag / M_REF) * 1.7);
      three.transportArrow.setLength(len);
      setDir(three.transportArrow.group, m.M);
      const u = { x: m.M.x / m.Mmag, y: m.M.y / m.Mmag };
      three.transportArrow.group.position.set(-u.x * len / 2, Y(Math.min(ZMAX * 0.92, m.De * 0.9)), u.y * len / 2);
    } else three.transportArrow.setLength(0);
    three.L.surface.set(m.valid && s.speed > 0 ? `surface current · ${Math.abs(m.surfaceRel).toFixed(0)}° ${m.side} (idealised)` : '');
    three.L.surface.el.hidden = !(m.valid && s.speed > 0);
    three.L.transport.set(m.valid && m.Mmag > 0 ? `net transport ${m.Mmag.toFixed(2)} m² s⁻¹ · 90° ${m.side} of wind` : '');
    three.L.transport.el.hidden = !(m.valid && m.Mmag > 0);
    three.L.warn.el.hidden = m.valid;
    three.L.wind.el.hidden = s.speed === 0;
  }

  function animate(dt) {
    t += dt;
    if (!app.reducedMotion) three.column.wave(t);
    const m = model();
    const arr = three.tracers.geometry.attributes.position.array;
    three.seeds.forEach((sd, i) => {
      const lv = m.levels[sd.level];
      if (lv && !app.reducedMotion) {
        const k = (0.9 / V_REF) * dt;
        sd.x += lv.x * k; sd.zz -= lv.y * k;
        if (sd.x > 1.6) sd.x -= 3.2; if (sd.x < -1.6) sd.x += 3.2; if (sd.zz > 1.6) sd.zz -= 3.2; if (sd.zz < -1.6) sd.zz += 3.2;
      }
      arr[3 * i] = sd.x; arr[3 * i + 1] = Y(DEPTHS[sd.level]); arr[3 * i + 2] = sd.zz;
    });
    three.tracers.geometry.attributes.position.needsUpdate = true;
    three.tracers.visible = m.valid && s.speed > 0;
  }

  // ------------------------------------------------------------------ DOM
  function sync(announce = false) {
    update3D();
    if (!dom.lat) return;
    const m = model();
    dom.lat.value = String(s.lat); dom.speed.value = String(s.speed); dom.dir.value = String(s.dir);
    const latTxt = `${Math.abs(s.lat)}°${s.lat > 0 ? 'N' : s.lat < 0 ? 'S' : ''}`;
    dom.latv.textContent = `${latTxt} · ${s.lat > 0 ? 'Northern' : s.lat < 0 ? 'Southern' : 'Equator'}`;
    dom.speedv.textContent = `${s.speed} m s⁻¹ · τ = ${m.tauMag.toFixed(3)} N m⁻²`;
    dom.dirv.textContent = `toward ${compass(s.dir)} (${s.dir}°)`;
    dom.lat.setAttribute('aria-valuetext', `${latTxt}`);
    dom.speed.setAttribute('aria-valuetext', `${s.speed} metres per second`);
    dom.dir.setAttribute('aria-valuetext', `wind blowing toward ${compass(s.dir)}, ${s.dir} degrees`);
    if (!m.valid) {
      dom.chips.innerHTML = `<span class="chip big">Ekman transport<b>undefined</b></span><span class="chip">Coriolis f<b>${m.f.toExponential(1)} s⁻¹</b></span><span class="chip">Rule<b>|lat| ≥ ${K.MIN_LAT}°</b></span>`;
    } else {
      dom.chips.innerHTML =
        `<span class="chip big">Net transport<b>${m.Mmag.toFixed(2)} m² s⁻¹</b></span>` +
        `<span class="chip big">Direction<b>${m.Mmag ? `90° ${m.side} → ${compass(bearingOf(m.M))}` : '—'}</b></span>` +
        `<span class="chip">Surface current<b>${(m.levels[0].speed * 100).toFixed(1)} cm s⁻¹</b></span>` +
        `<span class="chip">Decay depth D<b>${m.D.toFixed(0)} m</b></span>` +
        `<span class="chip">f<b>${(m.f * 1e4).toFixed(2)}×10⁻⁴ s⁻¹</b></span>`;
    }
    if (dom.fallback) drawFallback();
    if (announce) app.announce(m.valid ? `${latTxt}, wind ${s.speed} metres per second toward ${compass(s.dir)}. Net water transport ${m.Mmag.toFixed(2)} square metres per second, 90 degrees to the ${m.side} of the wind.` : 'Near the equator the Coriolis effect vanishes and Ekman transport is undefined.');
    if (app.isTextView() && app.activeId() === 'ocean') app.refreshText();
  }

  function set(o, announce = true) { Object.assign(s, o); sync(announce); }

  function buildControls(bar) {
    bar.innerHTML = `
      <div class="row">
        <div class="slider">
          <label for="o-lat"><span>Latitude <span class="tag model">model</span></span><b id="o-latv"></b></label>
          <input id="o-lat" type="range" min="-70" max="70" step="1" value="${s.lat}">
        </div>
        <div class="slider">
          <label for="o-speed"><span>Wind speed</span><b id="o-speedv"></b></label>
          <input id="o-speed" type="range" min="0" max="20" step="1" value="${s.speed}">
        </div>
        <div class="slider">
          <label for="o-dir"><span>Wind direction</span><b id="o-dirv"></b></label>
          <input id="o-dir" type="range" min="0" max="355" step="5" value="${s.dir}">
        </div>
      </div>
      <div class="row">
        <div class="pill-row" role="group" aria-label="Presets">
          <button class="choice" type="button" data-lat="45">45°N</button>
          <button class="choice" type="button" data-lat="-45">45°S</button>
          <button class="choice" type="button" data-lat="0">Equator</button>
          <button class="choice" type="button" data-calm="1">Calm</button>
        </div>
        <div class="readouts" id="o-chips"></div>
      </div>`;
    Object.assign(dom, { lat: bar.querySelector('#o-lat'), latv: bar.querySelector('#o-latv'), speed: bar.querySelector('#o-speed'), speedv: bar.querySelector('#o-speedv'), dir: bar.querySelector('#o-dir'), dirv: bar.querySelector('#o-dirv'), chips: bar.querySelector('#o-chips') });
    for (const [el, key] of [[dom.lat, 'lat'], [dom.speed, 'speed'], [dom.dir, 'dir']]) {
      el.addEventListener('input', () => set({ [key]: Number(el.value) }, false));
      el.addEventListener('change', () => set({ [key]: Number(el.value) }));
    }
    bar.querySelectorAll('[data-lat]').forEach((b) => b.addEventListener('click', () => set({ lat: Number(b.dataset.lat) })));
    bar.querySelector('[data-calm]').addEventListener('click', () => set({ speed: 0 }));
    sync();
  }

  function buildPanel(panel) {
    panel.innerHTML = `
      <section class="step"><h2><span class="n">1</span>Observe <span class="tag model">model</span></h2>
        <p>You are looking at a block of sea about 150 m deep. <b>White arrows</b>: the wind. <b>Teal arrows</b>: the current every 10 m from the surface down. <b>Gold arrow</b>: the net water transport of the whole wind-driven layer. N, E, S, W mark the compass.</p>
        <p class="small">Make your prediction below before you read the numbers.</p>
      </section>
      <section class="step" id="o-predict-slot"></section>
      <section class="step"><h2><span class="n">3</span>Explore</h2>
        <ul>
          <li>Compare the white wind arrows with the gold <b>net transport</b> arrow.</li>
          <li>Press <b>45°S</b>: everything mirrors, transport goes to the left.</li>
          <li>Press <b>Calm</b>: no stress, no current, no transport.</li>
          <li>Press <b>Equator</b>: f = 0, so the theory has nothing to balance the wind with.</li>
        </ul>
      </section>
      <section class="step"><h2><span class="n">4</span>Explain</h2>
        <p><b>Rotation deflects.</b> Earth's rotation (the <b>Coriolis effect</b>) deflects moving water to the <b>right</b> in the Northern Hemisphere and to the <b>left</b> in the Southern. Each layer drags the one below, which is turned a little further and moves more slowly: the arrows form a <b>spiral</b> that fades within about ${Math.round(Math.PI * K.decayDepth(45))} m at 45°.</p>
        <p><b>Wind vs transport.</b> In a steady Ekman layer the Coriolis force on the whole layer must balance the wind stress. A force can only balance the wind if it points against it, and Coriolis acts at right angles to the motion, so the <b>net water transport is 90° to the wind</b>, not along it.</p>
        <p class="small">The 45° surface angle is an idealised result (constant eddy viscosity, deep ocean). Real surface currents are often 10–45° off the wind; the 90° net transport is the robust part.</p>
        <p class="small">Why it matters: winds along a coast push surface water offshore and pull cold, nutrient-rich water up (coastal upwelling); converging Ekman transport piles water into the centre of ocean gyres.</p>
      </section>
      <section class="step"><h2><span class="n">5</span>Inspect · equations, units, assumptions</h2>
        <p class="eq">M = τ / (ρ f) &nbsp;[m² s⁻¹ per metre width], f = 2Ω sin φ</p>
        <p class="eq">|v(z)| = V₀ e^(−z/D), turning by z/D; D = √(2A_z/|f|)</p>
        <details><summary>Parameters and where they come from</summary><ul class="small">
          <li>τ = ρ_air C_D U² with ρ_air = 1.22 kg m⁻³, C_D = 1.3×10⁻³ (<b>assumption</b>: constant drag).</li>
          <li>ρ = 1025 kg m⁻³, Ω = 7.29×10⁻⁵ s⁻¹.</li>
          <li>A_z = ${K.AZ} m² s⁻¹ vertical eddy viscosity (<b>assumption</b>); it sets D and the spiral, but the net transport τ/(ρf) does not depend on it.</li>
          <li>Excluded: |φ| &lt; ${K.MIN_LAT}° (f → 0), coasts, the sea floor, time-varying winds.</li>
        </ul></details>
        <details><summary>Validity and lecture anchor</summary>
          <p class="small">Steady state, horizontally uniform wind, infinitely deep ocean. Useful for direction and scale of transport, not for a specific coast or day. Lecture anchor: 03 Ocean IV (momentum balance: wind stress + Coriolis + friction).</p>
        </details>
      </section>
      <section class="step" id="o-speak-slot"></section>`;
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const m = model();
    const C = 190, S = 120;
    const pt = (v, k) => `${C + v.x * k},${C - v.y * k}`;
    const wb = (s.dir * Math.PI) / 180;
    let arrows = '';
    if (m.valid && s.speed > 0) {
      m.levels.forEach((lv, i) => { arrows += `<line x1="${C}" y1="${C}" x2="${pt(lv, S / V_REF * 0.9).split(',')[0]}" y2="${pt(lv, S / V_REF * 0.9).split(',')[1]}" stroke="hsl(${185 + i * 3},70%,${62 - i * 2}%)" stroke-width="2.5" marker-end="url(#oa)"/>`; });
      const k = (S * 1.2) / M_REF;
      arrows += `<line x1="${C}" y1="${C}" x2="${C + m.M.x * k}" y2="${C - m.M.y * k}" stroke="#ffc857" stroke-width="7" marker-end="url(#oa)"/>`;
    }
    const wl = 40 + s.speed * 5;
    host.innerHTML = `<svg viewBox="0 0 380 380" width="520" role="img" aria-label="Top view: wind toward ${compass(s.dir)}; ${m.valid ? `currents turn ${m.side} with depth and the net transport points ${compass(bearingOf(m.M || { x: 0, y: 0 }))}, ${m.Mmag?.toFixed(2)} square metres per second` : 'equator, no Ekman transport'}.">
      <defs><marker id="oa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
      <rect width="380" height="380" rx="14" fill="#06213a"/>
      <circle cx="${C}" cy="${C}" r="150" fill="none" stroke="#2c5a7a" stroke-dasharray="3 5"/>
      <text x="${C}" y="28" fill="#9fd0ff" text-anchor="middle" font-size="14">N</text><text x="360" y="${C + 5}" fill="#9fd0ff" font-size="14">E</text>
      ${s.speed > 0 ? `<line x1="${C - Math.sin(wb) * wl}" y1="${C + Math.cos(wb) * wl}" x2="${C + Math.sin(wb) * wl}" y2="${C - Math.cos(wb) * wl}" stroke="#f2f7ff" stroke-width="4" stroke-dasharray="10 5" marker-end="url(#oa)"/>` : ''}
      ${arrows}
      ${m.valid ? '' : `<text x="${C}" y="${C + 70}" fill="#ffb3b3" text-anchor="middle" font-size="14">Equator: f ≈ 0, no Ekman balance</text>`}
      <text x="12" y="368" fill="#a3afc4" font-size="11">dashed white: wind · teal: currents 0–140 m · gold: net transport</text>
    </svg>`;
  }

  return {
    id: 'ocean', num: 3, label: 'Wind & ocean', color: 'var(--sea)',
    modelMeta: [oceanMeta, arrowMeta],
    hero: `<div class="kicker">Scene 3 · Wind-driven ocean <span class="tag model">idealised model</span></div><h1>Wind blows east. Which way does the water go?</h1><p>Wind drags the sea surface, but Earth is spinning underneath. Predict first, then watch the gold arrow.</p>`,
    buildPanel, buildControls,
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        three.controls.enabled = true; three.labels.show(true);
        app.renderer.domElement.setAttribute('aria-label', oceanMeta.description);
      }
      sync();
      update3D();
    },
    deactivate() { if (three) { three.controls.enabled = false; three.labels.show(false); } },
    render(dt) {
      if (!three) return;
      three.controls.update();
      animate(dt);
      app.renderer.render(three.scene, three.camera);
      three.labels.update(three.camera, app.renderer.domElement);
    },
    resize(w, h) {
      if (!three) return;
      const narrow = w < 700;
      three.camera.aspect = w / h; three.camera.fov = narrow ? 58 : 38;
      three.camera.setViewOffset(w, h, narrow ? 0 : -w * 0.13, h * (narrow ? -0.04 : 0.07), w, h);
      three.camera.updateProjectionMatrix();
    },
    reset() {
      Object.assign(s, { lat: 45, speed: 10, dir: 90 });
      if (three) { three.camera.position.copy(three.home.pos); three.controls.target.copy(three.home.target); three.userMoved = false; }
      sync(); app.announce('Ocean scene reset: 45°N, 10 m/s wind toward east.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { set({ lat: Math.max(-70, Math.min(70, s.lat + (e.key === 'ArrowRight' ? 5 : -5))) }); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const m = model();
      const latTxt = `${Math.abs(s.lat)}°${s.lat >= 0 ? 'N' : 'S'}`;
      if (!m.valid) return `<h2>Scene 3 in words and numbers</h2><p>At ${latTxt} the Coriolis parameter is almost zero, so the Ekman balance between wind stress and Coriolis force does not exist. Choose a latitude at least ${K.MIN_LAT}° from the equator.</p>`;
      const rows = m.levels.map((lv) => `<tr><th scope="row">${lv.z} m</th><td>${(lv.speed * 100).toFixed(2)}</td><td>${Math.abs(lv.relAngle).toFixed(0)}° ${lv.relAngle < 0 ? 'right' : lv.relAngle > 0 ? 'left' : ''}</td><td>${compass(bearingOf(lv))}</td></tr>`).join('');
      return `<h2>Scene 3 in words and numbers</h2><p>Idealised model at ${latTxt} with wind ${s.speed} m s⁻¹ toward ${compass(s.dir)} (stress ${m.tauMag.toFixed(3)} N m⁻²). Net transport ${m.Mmag.toFixed(2)} m² s⁻¹ per metre of width, directed 90° to the ${m.side} of the wind (toward ${m.Mmag ? compass(bearingOf(m.M)) : '—'}). Speed decays with e-folding depth ${m.D.toFixed(0)} m.</p>
        <table class="data"><caption>Current at each depth</caption><thead><tr><th scope="col">Depth</th><th scope="col">Speed (cm s⁻¹)</th><th scope="col">Angle to wind</th><th scope="col">Flows toward</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => {
      const m = model();
      return { lat: s.lat, speed: s.speed, dir: s.dir, valid: m.valid, tau: m.tauMag, M: m.M, Mmag: m.Mmag ?? null, transportRel: m.transportRel ?? null, surfaceRel: m.surfaceRel ?? null, D: m.D, levels: m.levels.map((l) => ({ z: l.z, speed: l.speed, rel: l.relAngle })), arrowLens: three ? three.currents.map((a) => a.length) : null, transportLen: three ? three.transportArrow.length : null, wave0: three ? three.column.surface.geometry.attributes.position.getY(60) : null };
    },
    api: { set: (o) => set(o, false) },
  };
}
