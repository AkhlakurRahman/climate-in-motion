// Scene 1 · Observed warming on a 3D globe (measured data: NASA GISTEMP v4).
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createEarth, createMarker, meta as earthMeta } from '../../models/earth.js';
import { createStarfield } from '../../models/starfield.js';
import { decodeFrame, describeYear, signed, valueAt } from '../science/climateData.js';
import { legendGradient, LIMIT } from '../science/colormap.js';
import { lonLatToVector, vectorToLonLat } from '../science/projection.js';
import { drawAnomalyMap, canvasFingerprint } from '../render/mapCanvas.js';
import { lineChart } from '../render/chart.js';

const LEIPZIG = { lon: 12.37, lat: 51.34 };

export function createEarthScene(app) {
  const { data, validation } = app;
  const years = data.years;
  const cache = new Map();
  const frameOf = (y) => { if (!cache.has(y)) cache.set(y, decodeFrame(data.frames[String(y)])); return cache.get(y); };
  const state = { idx: years.length - 1, playing: false, playClock: 0, probe: null };
  const texCanvas = document.createElement('canvas');
  texCanvas.width = 1800; texCanvas.height = 900;
  let three = null; // lazily built WebGL objects
  let dom = {};
  let chart = null;

  const year = () => years[state.idx];
  const stats = () => data.stats[String(year())];

  // ----------------------------------------------------------------- 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05080f);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 200);
    const start = lonLatToVector(-20, 30, 4.4);
    camera.position.set(start.x, start.y, start.z);
    const texture = new THREE.CanvasTexture(texCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = app.renderer.capabilities.getMaxAnisotropy();
    const earth = createEarth({ texture });
    scene.add(earth.group, createStarfield());
    const marker = createMarker();
    const p = lonLatToVector(LEIPZIG.lon, LEIPZIG.lat, 1.004);
    marker.position.set(p.x, p.y, p.z);
    marker.lookAt(p.x * 2, p.y * 2, p.z * 2);
    earth.group.add(marker);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.enablePan = false;
    controls.minDistance = 1.6; controls.maxDistance = 7; controls.rotateSpeed = 0.6;
    controls.autoRotateSpeed = 0.35;
    controls.listenToKeyEvents?.(app.renderer.domElement);
    const label = document.createElement('div');
    label.className = 'label3d'; label.textContent = 'Leipzig';
    const ray = new THREE.Raycaster();
    three = { scene, camera, texture, earth, marker, controls, label, ray, startPos: camera.position.clone() };
  }

  function onPointer(e) {
    if (!three) return;
    const r = app.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    three.ray.setFromCamera(ndc, three.camera);
    const hit = three.ray.intersectObject(three.earth.globe)[0];
    if (!hit) return;
    const local = three.earth.group.worldToLocal(hit.point.clone());
    const [lon, lat] = vectorToLonLat(local);
    setProbe(lon, lat);
  }

  function setProbe(lon, lat) {
    state.probe = { lon, lat };
    updateProbe();
  }
  function updateProbe() {
    if (!dom.probe) return;
    if (!state.probe) { dom.probe.innerHTML = `Click the ${app.webgl ? 'globe' : 'map'} to read one box`; return; }
    const { lon, lat } = state.probe;
    const v = valueAt(frameOf(year()), lon, lat);
    const fmt = (x, p, n) => `${Math.abs(x).toFixed(0)}°${x >= 0 ? p : n}`;
    dom.probe.innerHTML = `${fmt(lat, 'N', 'S')} ${fmt(lon, 'E', 'W')}: <b>${Number.isNaN(v) ? 'no data' : signed(v) + ' K'}</b>`;
  }

  // ----------------------------------------------------------------- update
  function redraw() {
    const y = year(), st = stats();
    drawAnomalyMap(texCanvas, frameOf(y), data.coast);
    if (three) three.texture.needsUpdate = true;
    if (app.webgl === false && dom.map2d) drawAnomalyMap(dom.map2d, frameOf(y), data.coast);
    if (dom.slider) {
      dom.slider.value = String(state.idx);
      dom.slider.setAttribute('aria-valuetext', `${y}: global ${signed(st.global)} kelvin`);
      dom.year.textContent = y;
      dom.yearSub.textContent = `global ${signed(st.global)} K`;
      dom.chips.innerHTML =
        `<span class="chip big">Global<b>${signed(st.global)} K</b></span>` +
        `<span class="chip">Arctic<b>${signed(st.arctic)}</b></span>` +
        `<span class="chip">Tropics<b>${signed(st.tropics)}</b></span>` +
        `<span class="chip">Data cover<b>${Math.round(st.coverage_area_pct)}%</b></span>`;
      dom.desc.textContent = describeYear(y, st);
    }
    chart?.setMarker(y, st.published_jd ?? st.global);
    updateProbe();
    if (app.isTextView() && app.activeId() === 'earth') app.refreshText();
  }

  function setIndex(i, announce = true) {
    state.idx = Math.max(0, Math.min(years.length - 1, i));
    redraw();
    if (announce) app.announce(describeYear(year(), stats()).split('. ').slice(0, 2).join('. ') + '.');
  }

  function togglePlay(force) {
    state.playing = force ?? !state.playing;
    if (state.playing && state.idx === years.length - 1) setIndex(0, false);
    if (dom.play) { dom.play.textContent = state.playing ? '❚❚' : '▶'; dom.play.setAttribute('aria-label', state.playing ? 'Pause' : 'Play through the years'); }
  }

  // ----------------------------------------------------------------- DOM
  function buildControls(bar) {
    const first = years[0], last = years.at(-1);
    bar.innerHTML = `
      <div class="row">
        <button class="play" id="e-play" type="button" aria-label="Play through the years">▶</button>
        <div class="yearbox" aria-hidden="true"><div class="y" id="e-year"></div><div class="s" id="e-yearsub"></div></div>
        <div class="slider">
          <label for="e-slider"><span>Year <span class="tag data">measured</span></span><span>${first}–${last} · ${years.length} snapshots</span></label>
          <input id="e-slider" type="range" min="0" max="${years.length - 1}" step="1" value="${state.idx}" aria-label="Year">
          <div class="ticks" aria-hidden="true">${[first, 1920, 1960, 2000, last].map((t) => `<span>${t}</span>`).join('')}</div>
        </div>
        <div class="legend" role="img" aria-label="Colour scale from minus ${LIMIT} to plus ${LIMIT} kelvin; blue cooler, red warmer than 1951 to 1980; hatched grey means no data">
          <div class="bar" style="background:${legendGradient()}"></div>
          <div class="lab"><span>−${LIMIT}</span><span>−2</span><span>0</span><span>+2</span><span>≥+${LIMIT} K</span></div>
          <div class="cap"><span>vs 1951–1980 average</span><span><i class="swatch-missing"></i> no data</span></div>
        </div>
      </div>
      <div class="row"><div class="readouts" id="e-chips" aria-hidden="true"></div><span class="chip" id="e-probe" aria-live="polite"></span></div>`;
    dom.play = bar.querySelector('#e-play');
    dom.slider = bar.querySelector('#e-slider');
    dom.year = bar.querySelector('#e-year');
    dom.yearSub = bar.querySelector('#e-yearsub');
    dom.chips = bar.querySelector('#e-chips');
    dom.probe = bar.querySelector('#e-probe');
    dom.play.addEventListener('click', () => togglePlay());
    dom.slider.addEventListener('input', () => { togglePlay(false); setIndex(Number(dom.slider.value)); });
  }

  function buildPanel(panel) {
    const v = validation;
    panel.innerHTML = `
      <section class="step"><h2><span class="n">1</span>Observe <span class="tag data">measured</span></h2>
        <p>Each coloured box (2° × 2°) is a <b>temperature anomaly</b>: how much warmer (red) or cooler (blue) that place was over one calendar year than <b>its own</b> 1951–1980 average.</p>
      </section>
      <section class="step" id="e-predict-slot"></section>
      <section class="step"><h2><span class="n">3</span>Explore</h2>
        <ul>
          <li>Press <b>▶</b> or drag the year slider; ← → also work.</li>
          <li>Turn the globe to the Arctic, then to the tropical Pacific. Which warms more?</li>
          <li>Click any box to read its value. The yellow ring marks Leipzig.</li>
          <li>Grey hatching = no measurements nearby. Watch it shrink after 1950.</li>
        </ul>
        <p id="e-desc" class="small" aria-live="off"></p>
        <div id="e-chart"></div>
        <div class="keyline"><span><i></i>NASA published global mean</span><span><i class="pipe"></i>this project's recomputation</span></div>
      </section>
      <section class="step"><h2><span class="n">4</span>Explain</h2>
        <p><b>Anomaly, not temperature.</b> Antarctica is still far below freezing; a red box only says it is warmer than it used to be there. Anomalies let us compare a desert with an ice sheet.</p>
        <p><b>Warming is unequal.</b> The Arctic warms two to three times as much as the global mean in these data: melting snow and sea ice expose darker surfaces that absorb more sunlight, and the shallow polar lower atmosphere traps the extra heat near the surface. Oceans warm more slowly than land because water stores heat deep and evaporates.</p>
        <p class="small">A single year also contains weather and El Niño noise; trust the multi-decade pattern more than one box.</p>
      </section>
      <section class="step"><h2><span class="n">5</span>Inspect</h2>
        <details><summary>Where the numbers come from</summary>
          <p class="small">${data.meta.product}. Baseline ${data.meta.baseline}. ${data.meta.annual_rule}. File modified ${data.meta.data_modified}; sha256 <code>${data.meta.source_sha256.slice(0, 16)}…</code></p>
          <p class="small">${data.meta.citation}</p>
          <p class="small">${data.meta.license}</p>
        </details>
        <details><summary>How the global mean is checked</summary>
          <p class="eq">global = Σ cos(φ)·T′ / Σ cos(φ) &nbsp;(valid boxes only)</p>
          <p class="small">Box area shrinks toward the poles as cos(latitude), so polar boxes count less. Recomputed from the grid and compared with NASA's own published series for ${v.n} years: RMSE ${v.rmse.toFixed(3)} K; every year since 1950 within 0.02 K (largest ${v.max1950.toFixed(3)} K). Before 1900 differences reach ${v.maxAll.toFixed(3)} K (${v.worst}) because less than 90 % of Earth was observed and NASA averages latitude zones with fixed weights.</p>
        </details>
      </section>
      <section class="step" id="e-speak-slot"></section>`;
    dom.desc = panel.querySelector('#e-desc');
    const s = data.series;
    chart = lineChart(panel.querySelector('#e-chart'), [
      { name: 'NASA published', x: s.years, y: s.published, cls: 'pub' },
      { name: 'pipeline', x: s.years, y: s.pipeline, cls: 'pipe' },
    ], { yTicks: [-0.5, 0, 0.5, 1, 1.5], xTicks: [1880, 1920, 1960, 2000, 2025], yLabel: 'K vs 1951–1980', ariaLabel: `Global mean temperature anomaly 1880 to ${s.years.at(-1)}, rising from about −0.2 K to about +1.2 K` });
    chart.svg.addEventListener('click', (e) => {
      const x = chart.xFromClient(e.clientX);
      let best = 0; years.forEach((y, i) => { if (Math.abs(y - x) < Math.abs(years[best] - x)) best = i; });
      togglePlay(false); setIndex(best);
    });
  }

  // ----------------------------------------------------------------- public scene API
  return {
    id: 'earth', num: 1, label: 'Observed warming', color: 'var(--warm)',
    modelMeta: [earthMeta],
    hero: `<div class="kicker">Scene 1 · Observed warming</div><h1>The planet has warmed. Has it warmed evenly?</h1><p>Real measurements from 1880 to ${years.at(-1)}. Colour shows each place's change from its own 1951–1980 average.</p>`,
    buildPanel, buildControls,
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        app.stage3d.appendChild(three.label);
        three.controls.enabled = true;
        app.renderer.domElement.addEventListener('pointerup', onPointerUp);
        app.renderer.domElement.addEventListener('pointerdown', onPointerDown);
        app.renderer.domElement.setAttribute('aria-label', earthMeta.description);
        window.__CIM_lookAt = (lon, lat) => {
          state.hold = true;
          const v = lonLatToVector(lon, lat, three.camera.position.length());
          three.camera.position.set(v.x, v.y, v.z); three.controls.target.set(0, 0, 0); three.controls.update();
        };
        window.__CIM_screenOf = (lon, lat) => {
          const v = lonLatToVector(lon, lat, 1);
          const p = new THREE.Vector3(v.x, v.y, v.z).project(three.camera);
          const r = app.renderer.domElement.getBoundingClientRect();
          return { x: r.left + (p.x * 0.5 + 0.5) * r.width, y: r.top + (-p.y * 0.5 + 0.5) * r.height };
        };
      }
      redraw();
    },
    deactivate() {
      togglePlay(false);
      if (three) { three.controls.enabled = false; three.label.remove(); }
      app.renderer?.domElement.removeEventListener('pointerup', onPointerUp);
      app.renderer?.domElement.removeEventListener('pointerdown', onPointerDown);
    },
    render(dt) {
      if (state.playing) {
        state.playClock += dt;
        const step = app.reducedMotion ? 2.2 : 1.1;
        if (state.playClock > step) {
          state.playClock = 0;
          if (state.idx >= years.length - 1) togglePlay(false); else setIndex(state.idx + 1, false);
        }
      }
      if (!three) return;
      three.controls.autoRotate = !app.reducedMotion && !state.dragging && !state.hold;
      three.controls.update(dt);
      const ring = three.marker.userData.ring;
      if (!app.reducedMotion) ring.scale.setScalar(1 + 0.25 * Math.sin(performance.now() / 400));
      app.renderer.render(three.scene, three.camera);
      // HTML label for Leipzig (hidden on the far side)
      const wp = three.marker.getWorldPosition(new THREE.Vector3());
      const facing = wp.clone().normalize().dot(three.camera.position.clone().sub(wp).normalize()) > 0.1;
      const sp = wp.clone().project(three.camera);
      const el = app.renderer.domElement;
      three.label.style.display = facing ? '' : 'none';
      three.label.style.left = `${(sp.x * 0.5 + 0.5) * el.clientWidth}px`;
      three.label.style.top = `${(-sp.y * 0.5 + 0.5) * el.clientHeight}px`;
    },
    resize(w, h) {
      if (!three) return;
      const narrow = w < 700;
      three.camera.aspect = w / h; three.camera.fov = narrow ? 46 : h < 720 ? 40 : 34;
      // shift the globe right of the headline and above the control bar
      three.camera.setViewOffset(w, h, narrow ? 0 : -w * 0.1, h * (narrow ? -0.08 : 0.07), w, h);
      three.camera.updateProjectionMatrix();
    },
    reset() {
      togglePlay(false); state.probe = null; setIndex(years.length - 1, false);
      if (three) { three.camera.position.copy(three.startPos); three.controls.target.set(0, 0, 0); three.controls.update(); }
      app.announce(`Scene reset to ${year()}.`);
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { togglePlay(false); setIndex(state.idx + (e.key === 'ArrowRight' ? 1 : -1)); return true; }
      if (e.key === ' ') { togglePlay(); return true; }
      if (e.key === 'Home') { setIndex(0); return true; }
      if (e.key === 'End') { setIndex(years.length - 1); return true; }
      return false;
    },
    fallback2D(host) {
      host.innerHTML = '';
      const c = document.createElement('canvas'); c.width = 1440; c.height = 720;
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'Flat world map of the temperature anomaly for the selected year. Same colours as the globe.');
      c.style.width = '100%'; c.style.cursor = 'crosshair';
      c.addEventListener('click', (e) => { const r = c.getBoundingClientRect(); setProbe(((e.clientX - r.left) / r.width) * 360 - 180, 90 - ((e.clientY - r.top) / r.height) * 180); });
      host.appendChild(c); dom.map2d = c; redraw();
    },
    textView() {
      const y = year();
      const rows = years.map((yy) => {
        const s = data.stats[String(yy)];
        return `<tr${yy === y ? ' aria-current="true"' : ''}><th scope="row">${yy}</th><td>${signed(s.global)}</td><td>${signed(s.nh)}</td><td>${signed(s.sh)}</td><td>${signed(s.arctic)}</td><td>${signed(s.tropics)}</td><td>${signed(s.antarctic)}</td><td>${Math.round(s.coverage_area_pct)} %</td><td>${s.published_jd === null ? '—' : signed(s.published_jd)}</td></tr>`;
      }).join('');
      const z = data.zonal[String(y)], lat = data.lat;
      const bands = [[60, 90], [30, 60], [0, 30], [-30, 0], [-60, -30], [-90, -60]].map(([lo, hi]) => {
        let n = 0, d = 0; lat.forEach((la, i) => { if (la >= lo && la < hi && z[i] !== null) { const w = Math.cos(la * Math.PI / 180); n += w * z[i]; d += w; } });
        return `<tr><th scope="row">${lo}° to ${hi}°</th><td>${d ? signed(n / d) : 'no data'}</td></tr>`;
      }).join('');
      return `<h2>Scene 1 in words and numbers</h2><p>${describeYear(y, stats())}</p>
        <table class="data"><caption>Area-weighted annual anomalies in K relative to 1951–1980 (measured, NASA GISTEMP v4). Last column: NASA's published global value.</caption>
        <thead><tr><th scope="col">Year</th><th scope="col">Global</th><th scope="col">North</th><th scope="col">South</th><th scope="col">Arctic &gt;64°N</th><th scope="col">Tropics</th><th scope="col">Antarctic &lt;64°S</th><th scope="col">Area with data</th><th scope="col">NASA</th></tr></thead><tbody>${rows}</tbody></table>
        <table class="data" style="max-width:360px;margin-top:18px"><caption>${y}: mean anomaly by latitude band (K)</caption><tbody>${bands}</tbody></table>`;
    },
    debug: () => ({ year: year(), index: state.idx, years: years.slice(), fingerprint: canvasFingerprint(texCanvas), playing: state.playing, hasGlobe: !!three, leipzig: valueAt(frameOf(year()), LEIPZIG.lon, LEIPZIG.lat), autoRotate: three?.controls.autoRotate ?? null }),
    setIndex, years,
  };

  function onPointerDown(e) { state.down = { x: e.clientX, y: e.clientY }; state.dragging = true; state.hold = false; }
  function onPointerUp(e) {
    state.dragging = false;
    if (state.down && Math.hypot(e.clientX - state.down.x, e.clientY - state.down.y) < 5) onPointer(e);
    state.down = null;
  }
}
