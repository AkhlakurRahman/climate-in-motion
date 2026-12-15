// Scene 2 · Energy balance: S0/4 geometry, CO₂ forcing, illustrative aerosol cooling,
// transient vs equilibrium warming. Toy model (labelled), not a prediction.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as E from '../science/energy.js';
import { signed } from '../science/climateData.js';
import { createSun, meta as sunMeta } from '../../models/sun.js';
import { createSunlightSkin, createEmissionShell, planetTexture, meta as planetMeta } from '../../models/energyEarth.js';
import { createArrow } from '../../models/arrow.js';
import { createStarfield, mulberry32 } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';
import { lineChart } from '../render/chart.js';

const SIM_YEARS_PER_SECOND = 8;
const WINDOW_YEARS = 120;
const W_PER_UNIT = 240; // arrow length scale for the big fluxes
const ASR = E.absorbedSolar();
const REFLECTED = E.meanInsolation() - ASR;

export function createEnergyScene(app) {
  const s = { co2: E.CO2_REF, aerosol: 0, T: 0, t: 0, since: 0, spread: 0, playing: true, history: [] };
  let three = null, dom = {}, chart = null, chartClock = 0;

  const F = () => E.totalForcing({ co2: s.co2, aerosol: s.aerosol });
  const Teq = () => E.equilibriumWarming(F());
  const R = () => E.imbalance(F(), s.T);
  const olr = () => E.outgoingLongwave(F(), s.T);
  const fmt = (x, d = 2) => signed(x, d);
  const record = () => { s.history.push({ t: s.t, T: s.T, Teq: Teq(), R: R() }); while (s.history.length && s.history[0].t < s.t - WINDOW_YEARS) s.history.shift(); };
  record();

  function advance(years) {
    let left = years;
    while (left > 1e-9) {
      const dt = Math.min(0.25, left);
      s.T = E.stepTemperature(s.T, F(), dt);
      s.t += dt; s.since += dt; left -= dt;
      record();
    }
  }

  function setForcing({ co2 = s.co2, aerosol = s.aerosol } = {}, announce = true) {
    const changed = co2 !== s.co2 || aerosol !== s.aerosol;
    s.co2 = co2; s.aerosol = aerosol;
    if (changed) s.since = 0;
    sync();
    if (announce && changed) app.announce(`CO₂ ${s.co2} ppm, aerosol ${fmt(s.aerosol, 1)} W per square metre. Forcing ${fmt(F())} W per square metre. Equilibrium warming ${fmt(Teq())} K; it is reached only after several decades.`);
  }

  // ------------------------------------------------------------------ 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080f);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200);
    camera.position.set(-0.6, 2.4, 12.6);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 4; controls.maxDistance = 16;
    controls.target.set(-2.4, 0.75, 0);
    controls.listenToKeyEvents?.(app.renderer.domElement);
    scene.add(createStarfield({ seed: 7 }));
    scene.add(new THREE.AmbientLight(0x6b7fa8, 0.35));
    const sunLight = new THREE.DirectionalLight(0xfff1d0, 2.6); sunLight.position.set(-10, 1, 1); scene.add(sunLight);

    const sun = createSun({ radius: 0.9 }); sun.position.set(-7.2, 0, 0); scene.add(sun);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.MeshStandardMaterial({ map: planetTexture(app.data.coast), roughness: 0.85, metalness: 0, emissive: new THREE.Color(0xff4a1c), emissiveIntensity: 0 }));
    planet.rotation.y = 0.6; planet.rotation.z = 0.41; // axial tilt, decorative
    scene.add(planet);

    // beam of sunlight Earth intercepts: an open cylinder of radius R from the Sun to the disc
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5.0, 64, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
    beam.rotation.z = Math.PI / 2; beam.position.set(-4.05, 0, 0); scene.add(beam);
    const beamEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(1, 1, 5.0, 48, 1, true)), new THREE.LineBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.12 }));
    beamEdge.rotation.z = Math.PI / 2; beamEdge.position.copy(beam.position); scene.add(beamEdge);

    // photons travelling inside the beam (decorative, frozen in reduced-motion mode)
    const N = 260, rnd = mulberry32(3);
    const ph = new Float32Array(N * 3), seeds = [];
    for (let i = 0; i < N; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * 0.97; seeds.push({ y: r * Math.sin(a), z: r * Math.cos(a), p: rnd() }); }
    const phGeo = new THREE.BufferGeometry(); phGeo.setAttribute('position', new THREE.BufferAttribute(ph, 3));
    const photons = new THREE.Points(phGeo, new THREE.PointsMaterial({ color: 0xffe08a, size: 0.07, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(photons);

    const skin = createSunlightSkin(); scene.add(skin.mesh);
    const shell = createEmissionShell(); scene.add(shell.group);

    const absorbed = createArrow({ color: 0xffc857, radius: 0.035, headRadius: 0.1 });
    absorbed.group.position.set(-0.55, 2.75, 0); absorbed.group.rotation.z = -Math.PI / 2; scene.add(absorbed.group);
    const reflected = createArrow({ color: 0xe8eef8, radius: 0.03, headRadius: 0.085 });
    reflected.group.position.set(-0.75, 1.05, 0); reflected.group.rotation.z = Math.PI * 0.62; scene.add(reflected.group);
    const outgoing = createArrow({ color: 0xff7a59, radius: 0.035, headRadius: 0.1 });
    outgoing.group.position.set(0.55, 1.08, 0); outgoing.group.rotation.z = Math.PI / 2; scene.add(outgoing.group);
    const net = createArrow({ color: 0x7be0a0, radius: 0.05, headRadius: 0.13, headLength: 0.22 });
    net.group.position.set(1.15, -1.25, 0); scene.add(net.group);

    const labels = createLabels(app.stage3d);
    const L = {
      sun: labels.add(sun, { text: 'Sun · S₀ = 1360 W m⁻²', offset: [0, 1.25, 0] }),
      disc: labels.add(skin.mesh, { text: '', offset: [-1.55, -1.25, 0] }),
      absorbed: labels.add(absorbed.group, { text: '', offset: [0.2, 0.15, 0] }),
      reflected: labels.add(reflected.group, { text: '', cls: 'small', offset: [-0.55, 0.55, 0] }),
      outgoing: labels.add(outgoing.group, { text: '', offset: [0.45, 1.55, 0] }),
      net: labels.add(net.group, { text: '', offset: [0.5, -0.32, 0] }),
      shell: labels.add(shell.group, { text: 'effective emission level', cls: 'small', offset: [1.0, 0.55, 0] }),
    };
    three = { scene, camera, controls, sun, planet, photons, seeds, skin, shell, absorbed, reflected, outgoing, net, labels, L, home: { pos: camera.position.clone(), target: controls.target.clone() }, userMoved: false, narrow: false };
    controls.addEventListener('start', () => { three.userMoved = true; });
  }

  // Portrait screens look along the beam from behind the planet so the Sun recedes into depth.
  function placeCamera() {
    if (three.narrow) { three.camera.position.set(3.2, 2.4, 7.6); three.controls.target.set(-2.2, 0.5, 0); }
    else { three.camera.position.copy(three.home.pos); three.controls.target.copy(three.home.target); }
    three.controls.update();
  }

  function update3D() {
    if (!three) return;
    const { skin, shell, absorbed, reflected, outgoing, net, planet, L } = three;
    skin.setMorph(s.spread);
    const flux = 1360 / (1 + 3 * s.spread);
    L.disc.set(s.spread < 0.5 ? `disc π R² · ${flux.toFixed(0)} W m⁻²` : `sphere 4 π R² · ${flux.toFixed(0)} W m⁻² on average`);
    shell.setRadius(1.2 + 0.03 * F());
    absorbed.setLength(ASR / W_PER_UNIT);
    reflected.setLength(REFLECTED / W_PER_UNIT);
    outgoing.setLength(olr() / W_PER_UNIT);
    const r = R();
    net.setLength(Math.min(2.2, Math.abs(r) * 0.35));
    net.group.rotation.z = r >= 0 ? Math.PI * 0.75 : -Math.PI * 0.25; // toward the planet = gaining energy
    net.setColor(r >= 0 ? 0xff9b5b : 0x5fb4ff);
    planet.material.emissiveIntensity = Math.max(0, Math.min(0.2, s.T * 0.05));
    L.absorbed.set(`absorbed ${ASR.toFixed(0)}`);
    L.reflected.set(`reflected ${REFLECTED.toFixed(0)}`);
    L.outgoing.set(`outgoing heat ${olr().toFixed(1)}`);
    L.net.set(Math.abs(r) < 0.005 ? 'in balance' : `${r > 0 ? 'gaining' : 'losing'} ${Math.abs(r).toFixed(2)} W m⁻²`);
    three.net.group.visible = Math.abs(r) >= 0.005;
  }

  function animatePhotons(dt) {
    const { photons, seeds } = three;
    const pos = photons.geometry.attributes.position.array;
    const x0 = -6.3, x1 = s.spread < 0.5 ? -1.55 : -1.0;
    seeds.forEach((sd, i) => {
      if (!app.reducedMotion) sd.p = (sd.p + dt * 0.35) % 1;
      let x = x0 + (x1 - x0) * sd.p;
      if (s.spread >= 0.5) x = Math.min(x, -Math.sqrt(Math.max(0, 1.02 - sd.y * sd.y - sd.z * sd.z)));
      pos[3 * i] = x; pos[3 * i + 1] = sd.y; pos[3 * i + 2] = sd.z;
    });
    photons.geometry.attributes.position.needsUpdate = true;
  }

  // ------------------------------------------------------------------ DOM
  function sync() {
    update3D();
    if (!dom.co2) return;
    dom.co2.value = String(s.co2); dom.aer.value = String(s.aerosol); dom.spread.value = String(Math.round(s.spread * 100));
    dom.co2v.textContent = `${s.co2} ppm (×${(s.co2 / E.CO2_REF).toFixed(2)})`;
    dom.aerv.textContent = `${fmt(s.aerosol, 1)} W m⁻²`;
    dom.spreadv.textContent = `${Math.round(s.spread * 100)} % · ${(1360 / (1 + 3 * s.spread)).toFixed(0)} W m⁻²`;
    dom.co2.setAttribute('aria-valuetext', `${s.co2} ppm, forcing ${fmt(E.co2Forcing(s.co2))} watts per square metre`);
    dom.aer.setAttribute('aria-valuetext', `${fmt(s.aerosol, 1)} watts per square metre (illustrative)`);
    dom.spread.setAttribute('aria-valuetext', `${Math.round(s.spread * 100)} percent wrapped; average ${(1360 / (1 + 3 * s.spread)).toFixed(0)} watts per square metre`);
    dom.year.textContent = `${Math.floor(s.since)} yr`;
    dom.chips.innerHTML =
      `<span class="chip big">Forcing F<b>${fmt(F())}</b></span>` +
      `<span class="chip">Imbalance ΔR<b>${fmt(R())}</b></span>` +
      `<span class="chip big">Warming now<b>${fmt(s.T)} K</b></span>` +
      `<span class="chip">Equilibrium<b>${fmt(Teq())} K</b></span>` +
      `<span class="chip">Outgoing<b>${olr().toFixed(1)}</b></span>`;
    if (dom.fallback) drawFallback();
  }

  function drawChart() {
    if (!dom.chart) return;
    const h = s.history.length ? s.history : [{ t: 0, T: 0, Teq: 0, R: 0 }];
    const xs = h.map((p) => p.t);
    const maxT = Math.max(1, ...h.map((p) => Math.abs(p.Teq)), ...h.map((p) => Math.abs(p.T)));
    const top = Math.ceil(maxT);
    const lo = Math.min(0, ...h.map((p) => Math.floor(Math.min(p.T, p.Teq))));
    chart = lineChart(dom.chart, [
      { x: xs, y: h.map((p) => p.Teq), cls: 'pub' },
      { x: xs, y: h.map((p) => p.T), cls: 'pipe' },
    ], { yTicks: [...new Set([lo, 0, top])], xTicks: [], yLabel: 'K · last 120 model years', ariaLabel: `Model warming ${fmt(s.T)} K now, equilibrium ${fmt(Teq())} K` });
  }

  function buildControls(bar) {
    bar.innerHTML = `
      <div class="row">
        <button class="play" id="g-play" type="button" aria-label="Pause model time">❚❚</button>
        <div class="yearbox" aria-hidden="true"><div class="y" id="g-year">0 yr</div><div class="s">since last change</div></div>
        <div class="slider">
          <label for="g-co2"><span>CO₂ concentration <span class="tag model">model</span></span><b id="g-co2v"></b></label>
          <input id="g-co2" type="range" min="140" max="1120" step="10" value="${s.co2}">
        </div>
        <div class="slider">
          <label for="g-aer"><span>Aerosol cooling <span class="tag illus">illustrative</span></span><b id="g-aerv"></b></label>
          <input id="g-aer" type="range" min="-2" max="0" step="0.1" value="${s.aerosol}">
        </div>
        <div class="slider">
          <label for="g-spread"><span>Sunlight: disc → sphere</span><b id="g-spreadv"></b></label>
          <input id="g-spread" type="range" min="0" max="100" step="1" value="0">
        </div>
      </div>
      <div class="row">
        <div class="pill-row" role="group" aria-label="CO₂ presets">
          <button class="choice" type="button" data-co2="280">Pre-industrial 280</button>
          <button class="choice" type="button" data-co2="420">Today ≈ 420</button>
          <button class="choice" type="button" data-co2="560">Double 560</button>
        </div>
        <div class="readouts" id="g-chips" aria-live="off"></div>
      </div>`;
    Object.assign(dom, {
      play: bar.querySelector('#g-play'), year: bar.querySelector('#g-year'), chips: bar.querySelector('#g-chips'),
      co2: bar.querySelector('#g-co2'), co2v: bar.querySelector('#g-co2v'), aer: bar.querySelector('#g-aer'), aerv: bar.querySelector('#g-aerv'),
      spread: bar.querySelector('#g-spread'), spreadv: bar.querySelector('#g-spreadv'),
    });
    dom.co2.addEventListener('input', () => setForcing({ co2: Number(dom.co2.value) }, false));
    dom.co2.addEventListener('change', () => setForcing({ co2: Number(dom.co2.value) }));
    dom.aer.addEventListener('input', () => setForcing({ aerosol: Number(dom.aer.value) }, false));
    dom.aer.addEventListener('change', () => setForcing({ aerosol: Number(dom.aer.value) }));
    dom.spread.addEventListener('input', () => { s.spread = Number(dom.spread.value) / 100; sync(); });
    bar.querySelectorAll('[data-co2]').forEach((b) => b.addEventListener('click', () => setForcing({ co2: Number(b.dataset.co2) })));
    dom.play.addEventListener('click', () => togglePlay());
    sync();
  }

  function togglePlay(force) {
    s.playing = force ?? !s.playing;
    if (dom.play) { dom.play.textContent = s.playing ? '❚❚' : '▶'; dom.play.setAttribute('aria-label', s.playing ? 'Pause model time' : 'Run model time'); }
  }

  function buildPanel(panel) {
    panel.innerHTML = `
      <section class="step"><h2><span class="n">1</span>Observe · why divide by four? <span class="tag model">model</span></h2>
        <p>The Sun delivers <b>1360 W m⁻²</b> onto a surface facing it. Earth intercepts sunlight with its shadow disc (area π R²) but spreads it over a rotating sphere (area 4 π R²): <b>four times</b> larger.</p>
        <p class="eq">1360 / 4 = 340 W m⁻² · (1 − 0.3) × 340 = 238 W m⁻² absorbed</p>
        <p class="small">Drag “Sunlight: disc → sphere” and watch the same energy thin out to a quarter.</p>
      </section>
      <section class="step" id="g-predict-slot"></section>
      <section class="step"><h2><span class="n">3</span>Explore</h2>
        <ul>
          <li>Press <b>Double 560</b>. The planet starts <b>gaining</b> energy: less heat escapes than sunlight is absorbed.</li>
          <li>Watch “warming now” creep toward “equilibrium”. The ocean's heat capacity delays it.</li>
          <li>Add aerosol cooling: it offsets part of the CO₂ forcing (opposite sign).</li>
          <li>Go back to 280 ppm: the planet <b>loses</b> energy until it returns to balance.</li>
        </ul>
        <div id="g-chart"></div>
        <div class="keyline"><span><i></i>equilibrium (where it is heading)</span><span><i class="pipe"></i>warming now (transient)</span></div>
      </section>
      <section class="step"><h2><span class="n">4</span>Explain</h2>
        <p><b>Absorbed vs emitted.</b> In balance, the 238 W m⁻² of absorbed sunlight equals the heat radiated to space. More CO₂ makes the air more opaque to infrared, so heat escapes from a <b>higher, colder level</b> (the orange shell) and less leaves: a forcing F.</p>
        <p><b>Delayed response.</b> The imbalance ΔR = F + λΔT heats the ocean. As the surface warms it radiates more (λ &lt; 0), ΔR shrinks, and the planet settles at ΔT = −F/λ. CO₂ does not “trap” heat for ever; it shifts the balance point.</p>
        <p class="small">Equilibrium warming for doubled CO₂ in this toy model: ${fmt(E.equilibriumWarming(E.F2X))} K; e-folding time ≈ ${E.timescaleYears().toFixed(0)} years.</p>
      </section>
      <section class="step"><h2><span class="n">5</span>Inspect · equations, units, assumptions</h2>
        <p class="eq">F_CO₂ = 5.35 · ln(C / 280 ppm) &nbsp;[W m⁻²]</p>
        <p class="eq">C_eff · dΔT/dt = F + λ ΔT &nbsp;→ ΔT_eq = −F / λ</p>
        <details><summary>Parameters and where they come from</summary><ul class="small">
          <li>S₀ = 1360 W m⁻², α = 0.3 (lecture 01 Basics II.2).</li>
          <li>5.35 W m⁻² (Myhre et al. 1998): doubling gives ${E.F2X.toFixed(2)} W m⁻².</li>
          <li>λ = ${E.LAMBDA} W m⁻² K⁻¹: <b>assumption</b> chosen so equilibrium warming for doubled CO₂ ≈ 3 K (IPCC AR6 best estimate; likely range 2.5–4 K).</li>
          <li>C_eff = ρ c_p h = 1025 kg m⁻³ × 3990 J kg⁻¹ K⁻¹ × 100 m = ${(E.HEAT_CAPACITY / 1e8).toFixed(2)}×10⁸ J m⁻² K⁻¹ (<b>assumption</b>: one 100 m ocean mixed layer).</li>
          <li>Aerosol slider: <b>illustrative</b> cooling only (0 to −2 W m⁻²). AR6 assessed total aerosol effective forcing ≈ −1.1 W m⁻² (very uncertain); the model ignores where aerosols are and how long they stay.</li>
        </ul></details>
        <details><summary>Validity: what this model cannot do</summary>
          <p class="small">One box, global mean only, constant feedbacks and no deep ocean. Real warming has a fast (years) and a slow (centuries) part, so true recovery after removing CO₂ is much slower and CO₂ itself is removed only slowly. Use it to explain signs and delays, not to forecast.</p>
          <p class="small">Lecture anchors: 01 Basics II.2–II.4 (energy balance, forcing, feedback parameter); 08 Atmospheric energy budget.</p>
        </details>
      </section>
      <section class="step" id="g-speak-slot"></section>`;
    dom.chart = panel.querySelector('#g-chart');
    drawChart();
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const L = (v) => 40 + v * 0.55;
    const r = R();
    host.innerHTML = `<svg viewBox="0 0 760 380" width="760" role="img" aria-label="Diagram: Sun on the left sends sunlight to Earth's disc; Earth absorbs ${ASR.toFixed(0)}, reflects ${REFLECTED.toFixed(0)} and emits ${olr().toFixed(1)} W per square metre; net ${r >= 0 ? 'gain' : 'loss'} ${Math.abs(r).toFixed(2)}.">
      <defs><radialGradient id="fs"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#ffb020" stop-opacity="0"/></radialGradient>
      <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
      <rect width="760" height="380" fill="#070c18" rx="14"/>
      <circle cx="80" cy="190" r="70" fill="url(#fs)"/><circle cx="80" cy="190" r="34" fill="#ffe9a8"/>
      <text x="80" y="290" fill="#e9eef8" text-anchor="middle" font-size="13">Sun 1360 W m⁻²</text>
      <rect x="120" y="120" width="300" height="140" fill="#ffd24a" opacity=".08"/>
      <ellipse cx="430" cy="190" rx="14" ry="70" fill="#ffd24a" opacity="${0.55 - 0.4 * s.spread}"/>
      <text x="430" y="285" fill="#ffd98a" text-anchor="middle" font-size="12">disc π R²</text>
      <circle cx="540" cy="190" r="70" fill="#1f5f9e" stroke="#ffd24a" stroke-opacity="${s.spread}" stroke-width="6"/>
      <text x="540" y="285" fill="#9fd0ff" text-anchor="middle" font-size="12">sphere 4 π R²</text>
      <line x1="500" y1="${110 - L(ASR) * 0.35}" x2="500" y2="112" stroke="#ffc857" stroke-width="5" marker-end="url(#ah)"/>
      <text x="492" y="40" fill="#ffd98a" text-anchor="end" font-size="12">absorbed ${ASR.toFixed(0)}</text>
      <line x1="585" y1="115" x2="585" y2="${115 - L(olr()) * 0.35}" stroke="#ff7a59" stroke-width="5" marker-end="url(#ah)"/>
      <text x="595" y="40" fill="#ffb59f" font-size="12">outgoing ${olr().toFixed(1)}</text>
      <text x="540" y="345" fill="${r >= 0 ? '#ffb59f' : '#9fd0ff'}" text-anchor="middle" font-size="14">${Math.abs(r) < 0.005 ? 'in balance' : (r > 0 ? 'gaining ' : 'losing ') + Math.abs(r).toFixed(2) + ' W m⁻²'} · warming ${fmt(s.T)} K → ${fmt(Teq())} K</text>
    </svg>`;
  }

  return {
    id: 'energy', num: 2, label: 'Energy balance', color: 'var(--sun)',
    modelMeta: [sunMeta, planetMeta],
    hero: `<div class="kicker">Scene 2 · Energy balance <span class="tag model">toy model</span></div><h1>Add CO₂. How fast does the planet respond?</h1><p>Sunlight in, heat out. Change the balance and follow the energy until it settles again.</p>`,
    buildPanel, buildControls,
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        three.controls.enabled = true; three.labels.show(true);
        app.renderer.domElement.setAttribute('aria-label', `${sunMeta.description} ${planetMeta.description}`);
      }
      togglePlay(s.playing);
      sync();
    },
    deactivate() { if (three) { three.controls.enabled = false; three.labels.show(false); } },
    render(dt) {
      if (s.playing) {
        advance(dt * SIM_YEARS_PER_SECOND);
        chartClock += dt;
        if (chartClock > 0.25) { chartClock = 0; sync(); drawChart(); }
      }
      if (!three) return;
      three.controls.update();
      if (!app.reducedMotion) three.planet.rotation.y += dt * 0.12;
      animatePhotons(dt);
      app.renderer.render(three.scene, three.camera);
      three.labels.update(three.camera, app.renderer.domElement);
    },
    resize(w, h) {
      if (!three) return;
      const narrow = w < 700;
      three.narrow = narrow;
      three.camera.aspect = w / h; three.camera.fov = narrow ? 52 : 36;
      three.camera.setViewOffset(w, h, narrow ? 0 : -w * 0.04, h * (narrow ? -0.06 : 0.06), w, h);
      three.camera.updateProjectionMatrix();
      if (!three.userMoved) placeCamera();
    },
    reset() {
      Object.assign(s, { co2: E.CO2_REF, aerosol: 0, T: 0, t: 0, since: 0, spread: 0, history: [] });
      record(); togglePlay(true);
      if (three) { three.userMoved = false; placeCamera(); }
      sync(); drawChart();
      app.announce('Energy scene reset: 280 ppm, in balance.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { setForcing({ co2: Math.max(140, Math.min(1120, s.co2 + (e.key === 'ArrowRight' ? 10 : -10))) }); return true; }
      if (e.key === ' ') { togglePlay(); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const rows = [
        ['Solar constant S₀', '1360', 'W m⁻²', 'sunlight on a surface facing the Sun'],
        ['Average over sphere S₀/4', '340', 'W m⁻²', 'disc area π R² spread over 4 π R²'],
        ['Absorbed (1 − α) S₀/4', ASR.toFixed(0), 'W m⁻²', 'with albedo α = 0.3'],
        ['CO₂ concentration', String(s.co2), 'ppm', `reference 280 ppm`],
        ['CO₂ forcing 5.35 ln(C/280)', fmt(E.co2Forcing(s.co2)), 'W m⁻²', 'positive = more energy kept'],
        ['Aerosol forcing (illustrative)', fmt(s.aerosol, 1), 'W m⁻²', 'negative = cooling'],
        ['Total forcing F', fmt(F()), 'W m⁻²', ''],
        ['Imbalance ΔR = F + λΔT', fmt(R()), 'W m⁻²', R() > 0.005 ? 'gaining energy' : R() < -0.005 ? 'losing energy' : 'in balance'],
        ['Warming now ΔT', fmt(s.T), 'K', `after ${s.since.toFixed(0)} model years`],
        ['Equilibrium ΔT = −F/λ', fmt(Teq()), 'K', `λ = ${E.LAMBDA} W m⁻² K⁻¹ (assumption)`],
        ['Outgoing heat', olr().toFixed(1), 'W m⁻²', 'equals absorbed at equilibrium'],
      ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td style="text-align:left">${r[3]}</td></tr>`).join('');
      return `<h2>Scene 2 in words and numbers</h2><p>Toy model. Earth catches sunlight on a disc and spreads it over a sphere four times larger. Extra CO₂ reduces outgoing heat, the planet gains energy and warms with a delay of about ${E.timescaleYears().toFixed(0)} years until outgoing heat again equals absorbed sunlight.</p>
        <table class="data"><caption>Current model state</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col">Unit</th><th scope="col" style="text-align:left">Meaning</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => ({ co2: s.co2, aerosol: s.aerosol, F: F(), T: s.T, Teq: Teq(), R: R(), olr: olr(), t: s.t, since: s.since, spread: s.spread, playing: s.playing, morph: three?.skin.mesh.morphTargetInfluences[0] ?? null, photon0: three ? three.photons.geometry.attributes.position.array[0] : null }),
    api: {
      set(o) { if (o.spread !== undefined) s.spread = o.spread; setForcing({ co2: o.co2 ?? s.co2, aerosol: o.aerosol ?? s.aerosol }, false); },
      advance(y) { advance(y); sync(); drawChart(); },
      pause() { togglePlay(false); },
    },
  };
}
