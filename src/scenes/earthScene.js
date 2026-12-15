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
import { placeLabels } from '../render/labels.js';

const LEIPZIG = { lon: 12.37, lat: 51.34 };
const ARCTIC_PIN = { lon: 20, lat: 82 };
const CAMS = { home: [-20, 30, 4.4], atlantic: [-30, 25, 3.9], arctic: [15, 66, 3.7], pacific: [-160, 10, 3.9] };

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
    controls.minDistance = 1.6; controls.maxDistance = 7; controls.rotateSpeed = 0.6; controls.enableZoom = false;
    controls.autoRotateSpeed = 0.35;
    controls.listenToKeyEvents?.(app.renderer.domElement);
    const label = document.createElement('div');
    label.className = 'label3d'; label.textContent = 'Leipzig';
    const arcticLabel = document.createElement('div');
    arcticLabel.className = 'label3d'; arcticLabel.textContent = 'Arctic';
    const ray = new THREE.Raycaster();
    three = { scene, camera, texture, earth, marker, controls, label, arcticLabel, ray, startPos: camera.position.clone() };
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
    }
    if (dom.desc) dom.desc.textContent = describeYear(y, st);
    if (three) {
      const lv = valueAt(frameOf(y), LEIPZIG.lon, LEIPZIG.lat);
      three.label.innerHTML = `Leipzig <b>${Number.isNaN(lv) ? 'no data' : signed(lv) + ' K'}</b>`;
      three.arcticLabel.innerHTML = `Arctic mean <b>${signed(st.arctic)} K</b>`;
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

  function buildPlot(host) {
    const s = data.series;
    host.innerHTML = `<figcaption><b>Global mean</b> vs 1951–1980 <span class="tag data">measured</span></figcaption><div id="e-chart"></div>
      <div class="keyline"><span><i></i>NASA published</span><span><i class="pipe"></i>this project</span><span><i class="dot"></i>selected year</span></div><p id="e-desc" class="sr-only"></p>`;
    dom.desc = host.querySelector('#e-desc');
    chart = lineChart(host.querySelector('#e-chart'), [
      { name: 'NASA published', x: s.years, y: s.published, cls: 'pub' },
      { name: 'pipeline', x: s.years, y: s.pipeline, cls: 'pipe' },
    ], { yTicks: [-0.5, 0, 0.5, 1, 1.5], xTicks: [1880, 1920, 1960, 2000, 2025], yLabel: 'ΔT (K)', ariaLabel: `Global mean temperature anomaly 1880 to ${s.years.at(-1)}, rising from about −0.2 K to about +1.2 K` });
    chart.svg.addEventListener('click', (e) => {
      const x = chart.xFromClient(e.clientX);
      let best = 0; years.forEach((y, i) => { if (Math.abs(y - x) < Math.abs(years[best] - x)) best = i; });
      togglePlay(false); setIndex(best);
    });
    redraw();
  }

  function flyTo(k, hold = true) {
    if (!three) return;
    state.hold = hold;
    const [lon, lat, d] = CAMS[k];
    const v = lonLatToVector(lon, lat, d);
    app.fly(three.camera, three.controls, { pos: [v.x, v.y, v.z], target: [0, 0, 0] });
  }

  // ----------------------------------------------------------------- public scene API
  return {
    id: 'earth', num: 1, label: 'Observed warming', color: 'var(--warm)',
    modelMeta: [earthMeta],
    buildControls, buildPlot,
    sources: () => {
      const v = validation;
      return `<p class="small">${data.meta.product}. Baseline ${data.meta.baseline}. ${data.meta.annual_rule}. File modified ${data.meta.data_modified}; sha256 <code>${data.meta.source_sha256.slice(0, 16)}…</code></p>
        <p class="small">${data.meta.citation} ${data.meta.license}</p>
        <p class="small">Area weighting: box area shrinks toward the poles as cos(latitude). Recomputed global means vs NASA's published series for ${v.n} years: RMSE ${v.rmse.toFixed(3)} K; every year since 1950 within 0.02 K (largest ${v.max1950.toFixed(3)} K). Before 1900 differences reach ${v.maxAll.toFixed(3)} K (${v.worst}) because less than 90 % of Earth was observed.</p>`;
    },
    chainValues: () => { const st = stats(); return [String(year()), `${signed(st.global)} K`, `${signed(st.arctic)} K`, st.global > 0.15 ? `×${(st.arctic / st.global).toFixed(1)}` : 'n/a']; },
    applyBeat(id) {
      if (id === '_open') { flyTo('home', false); }
      else if (id === 'anomaly') { togglePlay(false); setIndex(years.length - 1, false); flyTo('atlantic'); }
      else if (id === 'time') { flyTo('atlantic', false); if (!state.playing) { setIndex(0, false); togglePlay(true); } }
      else if (id === 'arctic') { togglePlay(false); setIndex(years.length - 1, false); flyTo('arctic'); }
      else if (id === 'gaps') { togglePlay(false); setIndex(Math.max(0, years.indexOf(1900)), false); flyTo('pacific'); }
      else if (id === '_free') { state.hold = false; }
    },
    activate() {
      if (app.webgl) {
        if (!three) build3D();
        app.stage3d.appendChild(three.label);
        app.stage3d.appendChild(three.arcticLabel);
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
      if (three) { three.controls.enabled = false; three.label.remove(); three.arcticLabel.remove(); }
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
      const ap = lonLatToVector(ARCTIC_PIN.lon, ARCTIC_PIN.lat, 1.0);
      const aw = three.earth.group.localToWorld(new THREE.Vector3(ap.x, ap.y, ap.z));
      const aFacing = aw.clone().normalize().dot(three.camera.position.clone().sub(aw).normalize()) > 0.15;
      const as = aw.clone().project(three.camera);
      three.arcticLabel.style.display = aFacing ? '' : 'none';
      const W = el.clientWidth, H = el.clientHeight;
      placeLabels(app.stage3d, [
        { el: three.label, x: (sp.x * 0.5 + 0.5) * W, y: (-sp.y * 0.5 + 0.5) * H },
        { el: three.arcticLabel, x: (as.x * 0.5 + 0.5) * W, y: (-as.y * 0.5 + 0.5) * H },
      ], W);
    },
    resize(w, h) {
      if (!three) return;
      const narrow = w < 700;
      three.camera.aspect = w / h; three.camera.fov = narrow ? 46 : h < 720 ? 40 : 34;
      app.frame(three.camera, w, h);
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
