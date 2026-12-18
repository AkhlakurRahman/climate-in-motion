// Chapter 7 · Ice sheet & sea level: mass balance → sea-level equivalent (05 Cryosphere slide 13), grounded vs floating ice
// (slide 10), thermosteric expansion and the 1990s budget (04 Ocean thermodynamics slide 5). Toy model, labelled.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import * as S from '../science/icesheet.js';
import { createArrow } from '../../models/arrow.js';
import { createStarfield } from '../../models/starfield.js';
import { createLabels } from '../render/labels.js';
import { lineChart } from '../render/chart.js';

export const meta = {
  id: 'ice-sheet-section', title: 'Ice sheet cross-section with floating shelf and sea-level gauge',
  description: 'A cut-away ice sheet resting on bedrock that dips below sea level towards the coast, ending in a floating ice shelf; snow falls on the high interior, the lower surface melts, icebergs calve at the shelf front, and a gauge in the ocean shows the computed sea-level change. Heights are not to scale.',
  license: 'MIT, original procedural geometry',
};

const YEARS_PER_SECOND = 2;
const SHELF_GT = 1000;          // illustrative floating-shelf mass that melts in the "float" beat
const SHELF_RATE = 100;         // Gt per model year while the shelf melts (illustrative; ~5 s on screen)
const PLOT_YEARS = 40;
const RAMP = 400;               // Gt/yr per real second for eased slider changes
const XD = -5, XG = 1.2, XF = 3.2; // ice divide, grounding line, shelf front (scene units)
const GAUGE_X = 3.9, GAUGE_H = 1.0;
const DEF = { acc: 600, melt: 300, calving: 300, heat: 0 };
const CAMS = {
  wide: { pos: [0.6, 3.4, 20], target: [0.2, 1.1, 0] },
  coast: { pos: [2.4, 2.6, 12.5], target: [1.2, 0.8, 0] },
  shelf: { pos: [3.0, 2.0, 10.5], target: [2.2, 0.5, 0] },
  ocean: { pos: [3.0, 2.2, 11.5], target: [2.4, 0.6, 0] },
};
const bed = (x) => { // bedrock top: high inland, below sea level at the grounding line (slide 10)
  const P = [[-6, 0.5], [-3, 0.4], [-1, 0.0], [XG, -0.55], [2.4, -1.15], [6, -1.3]];
  for (let i = 1; i < P.length; i++) if (x <= P[i][0]) { const [x0, y0] = P[i - 1], [x1, y1] = P[i]; return y0 + ((x - x0) / (x1 - x0)) * (y1 - y0); }
  return P[P.length - 1][1];
};
const surf = (x) => 0.06 + 2.4 * Math.sqrt(Math.max(0, (XG - x) / (XG - XD))); // parabolic (plastic-like) profile, illustrative
const sgn = (x, d = 1) => (x > 0 ? '+' : x < 0 ? '−' : '±') + Math.abs(x).toFixed(d);
const RANGES = [5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

export function createIceSheetScene(app) {
  const s = { ...DEF, goal: {}, year: 0, massGt: 0, shelfLeft: SHELF_GT, shelfMeltedGt: 0, shelfMelting: false, heatJ: 0, playing: true, mode: 'model', seg: null };
  let three = null, dom = {}, plot = null, plotKey = '';

  const balance = () => S.massBalance(s);                                   // Gt/yr
  const slIce = () => -s.massGt * S.mmPerGt();                              // mm
  const slShelf = () => S.floatingMeltRise(s.shelfMeltedGt * 1e12) * 1000;  // mm
  const slThermo = () => S.thermostericRise(s.heatJ) * 1000;                // mm
  const total = () => slIce() + slShelf() + slThermo();
  const rate = () => S.seaLevelRateMmPerYr(s) + S.thermostericRise(s.heat * 1e22) * 1000; // mm/yr (shelf transient excluded)
  const ela = () => XG - 0.15 * (XG - XD) - (s.melt / Math.max(1, s.acc + s.melt)) * 0.7 * (XG - XD); // illustrative equilibrium line

  function advanceState(st, years) {
    st.massGt += S.massBalance(st) * years;
    if (st.shelfMelting && st.shelfLeft > 0) { const dm = Math.min(st.shelfLeft, SHELF_RATE * years); st.shelfLeft -= dm; st.shelfMeltedGt += dm; }
    st.heatJ += st.heat * 1e22 * years;
    st.year += years;
  }
  const advance = (years) => advanceState(s, years);
  function newSegment() { s.seg = { t0: s.year, snap: { acc: s.acc, melt: s.melt, calving: s.calving, heat: s.heat, massGt: s.massGt, shelfLeft: s.shelfLeft, shelfMeltedGt: s.shelfMeltedGt, shelfMelting: s.shelfMelting, heatJ: s.heatJ, year: s.year } }; }
  const totalOf = (st) => -st.massGt * S.mmPerGt() + S.floatingMeltRise(st.shelfMeltedGt * 1e12) * 1000 + S.thermostericRise(st.heatJ) * 1000;
  function resetState() { Object.assign(s, { year: 0, massGt: 0, shelfLeft: SHELF_GT, shelfMeltedGt: 0, shelfMelting: false, heatJ: 0 }); }
  newSegment();

  // ------------------------------------------------------------------ 3D
  function build3D() {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060a);
    scene.add(createStarfield({ seed: 71, count: 380 }));
    scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x0a1420, 1.1));
    const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(-4, 7, 5); scene.add(dl);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 100);
    camera.position.fromArray(CAMS.wide.pos);
    const controls = new OrbitControls(camera, app.renderer.domElement);
    Object.assign(controls, { enableDamping: true, enablePan: false, enableZoom: false });
    controls.target.fromArray(CAMS.wide.target);
    const DEPTH = 3;
    const extrude = (shape) => { const g = new THREE.ExtrudeGeometry(shape, { depth: DEPTH, bevelEnabled: false }); g.translate(0, 0, -DEPTH / 2); return g; };

    // bedrock
    const rock = new THREE.Shape(); rock.moveTo(-6, -2);
    for (let x = -6; x <= 6.001; x += 0.25) rock.lineTo(x, bed(x));
    rock.lineTo(6, -2); rock.closePath();
    scene.add(new THREE.Mesh(extrude(rock), new THREE.MeshStandardMaterial({ color: 0x4a3f36, roughness: 0.95 })));
    // grounded ice: surface profile down to the grounding line, back along the bed
    const ice = new THREE.Shape(); ice.moveTo(XD, bed(XD));
    for (let x = XD; x <= XG + 1e-6; x += 0.1) ice.lineTo(x, surf(x));
    for (let x = XG; x >= XD - 1e-6; x -= 0.1) ice.lineTo(x, bed(x));
    ice.closePath();
    const iceGeo = extrude(ice);
    iceGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(iceGeo.attributes.position.count * 3), 3));
    const iceMesh = new THREE.Mesh(iceGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: 0x6f93b0, emissiveIntensity: 0.1 }));
    // floating shelf: ~90 % below the waterline (ρ_i/ρ_sea)
    const SH = 0.55, sub = 917 / S.RHO_SEA;
    const shelfGeo = new THREE.BoxGeometry(XF - XG, SH, DEPTH - 0.06); shelfGeo.translate((XF - XG) / 2, 0, 0); // inset: no coplanar faces with the sea box
    const shelf = new THREE.Mesh(shelfGeo, new THREE.MeshStandardMaterial({ color: 0xdcecff, roughness: 0.55, emissive: 0x7aa6c8, emissiveIntensity: 0.12 }));
    shelf.position.set(XG, SH / 2 - sub * SH, 0);
    // ocean
    const sea = new THREE.Mesh(new THREE.BoxGeometry(6 - XG, 1.22, DEPTH), new THREE.MeshStandardMaterial({ color: 0x0f3a5c, transparent: true, opacity: 0.5, roughness: 0.3, depthWrite: false }));
    sea.position.set((6 + XG) / 2, -0.61, 0); // bottom stays just above the rock floor (no z-fighting)
    const seaTop = new THREE.Mesh(new THREE.PlaneGeometry(6 - XG, DEPTH), new THREE.MeshStandardMaterial({ color: 0x1d5f8a, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
    seaTop.rotation.x = -Math.PI / 2; seaTop.position.set(sea.position.x, 0, 0);
    // snowfall over the accumulation zone
    const N = 220, snowPos = new Float32Array(N * 3), rnd = mulberry(7);
    for (let i = 0; i < N; i++) { snowPos[i * 3] = XD + 0.2 + rnd() * 3.8; snowPos[i * 3 + 1] = 1 + rnd() * 2.6; snowPos[i * 3 + 2] = (rnd() - 0.5) * DEPTH; }
    const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPos, 3));
    const snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.85 }));
    // melt-water arrow, calving bergs, heat arrow, gauge
    const meltA = createArrow({ color: 0x5fd2ff, radius: 0.04, headRadius: 0.12, headLength: 0.22, emissive: 0.7 });
    const heatA = createArrow({ color: 0xff7a4d, radius: 0.05, headRadius: 0.14, headLength: 0.26, emissive: 0.7 });
    heatA.group.rotation.z = -Math.PI / 2; heatA.group.position.set(2.5, 1.4, 0.6);
    const bergs = Array.from({ length: 4 }, (_, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.4), shelf.material); m.userData.phase = i / 4; return m; });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, GAUGE_H + 1.25, 10), new THREE.MeshStandardMaterial({ color: 0x8c8c8c }));
    pole.position.set(GAUGE_X, (GAUGE_H + 0.05 - 1.2) / 2, 0.9); // from the sea floor to just above the gauge range
    const zero = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.02), new THREE.MeshBasicMaterial({ color: 0xefe9df }));
    zero.position.set(GAUGE_X, 0, 0.9);
    const fillGeo = new THREE.CylinderGeometry(0.12, 0.12, 1, 18); fillGeo.translate(0, 0.5, 0);
    const fill = new THREE.Mesh(fillGeo, new THREE.MeshStandardMaterial({ color: 0x3fd0c0, emissive: 0x3fd0c0, emissiveIntensity: 0.45 }));
    fill.position.set(GAUGE_X, 0, 0.9);
    const elaLine = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, DEPTH + 0.02), new THREE.MeshBasicMaterial({ color: 0xffc35a }));
    // ice flow: slowly downhill from the accumulation zone to the coast (drawn just in front of the ice face)
    const flowA = createArrow({ color: 0xdff3ff, radius: 0.035, headRadius: 0.11, headLength: 0.22, emissive: 0.5 });
    flowA.setLength(3.1); flowA.group.position.set(-3.3, 1.25, DEPTH / 2 + 0.06); flowA.group.rotation.z = -Math.atan2(0.8, 3.2);
    scene.add(iceMesh, shelf, sea, seaTop, snow, meltA.group, heatA.group, flowA.group, pole, zero, fill, elaLine, ...bergs);

    const anchor = (x, y, z) => { const o = new THREE.Object3D(); o.position.set(x, y, z); scene.add(o); return o; };
    const labels = createLabels(app.stage3d);
    const aAcc = anchor(-3.0, 3.0, 0), aMelt = anchor(0, 0, 1.5), aCalve = anchor(XF + 0.55, 0.55, 1.2), aShelf = anchor((XG + XF) / 2, 0.25, 1.5);
    const aGauge = anchor(GAUGE_X, -0.85, 0.9), aHeat = anchor(2.2, -0.45, 1.2), aEla = anchor(0, 0, -1.5), aMass = anchor(-4.3, 1.3, 1.5);
    const L = {
      acc: labels.add(aAcc, { text: '', cls: 'key' }), melt: labels.add(aMelt, { text: '', cls: 'key' }), calve: labels.add(aCalve, { text: '', cls: 'small key' }),
      shelf: labels.add(aShelf, { text: '', cls: 'small key' }), gauge: labels.add(aGauge, { text: '', cls: 'key' }), heat: labels.add(aHeat, { text: '', cls: 'key' }),
      ela: labels.add(aEla, { text: 'equilibrium line: snowfall = melt', cls: 'small' }), mass: labels.add(aMass, { text: '', cls: 'small' }),
      flow: labels.add(flowA.group, { text: 'ice flows slowly downhill to the coast', cls: 'small', offset: [1.3, -0.15, 0] }),
    };
    three = { scene, camera, controls, iceGeo, shelf, sea, snow, snowPos, snowGeo, meltA, heatA, bergs, fill, elaLine, aAcc, aMelt, aCalve, aShelf, aGauge, aHeat, aEla, aMass, labels, L, view: 'wide', units: GAUGE_H / 10, t: 0, elaDrawn: null };
    controls.addEventListener('start', () => { three.view = 'free'; });
  }

  function paintIce(xe) {
    const { iceGeo } = three, p = iceGeo.attributes.position, c = iceGeo.attributes.color;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), abl = x > xe;
      c.setXYZ(i, abl ? 0.62 : 0.93, abl ? 0.78 : 0.96, abl ? 0.9 : 1.0);
    }
    c.needsUpdate = true; three.elaDrawn = xe;
  }

  function update3D(dt = 0) {
    if (!three) return;
    const T = three; T.t += dt;
    const xe = ela();
    if (T.elaDrawn === null || Math.abs(T.elaDrawn - xe) > 0.02) paintIce(xe);
    T.elaLine.position.set(xe, surf(xe) + 0.01, 0);
    T.aEla.position.set(xe, surf(xe) - 0.55, 1.5); // below the line, clear of the melt label above the surface
    // snow: draw count ∝ accumulation, falling
    const n = Math.round((Math.min(1000, s.acc) / 1000) * (T.snowPos.length / 3));
    T.snowGeo.setDrawRange(0, n);
    if (dt > 0 && !app.reducedMotion) {
      for (let i = 0; i < n; i++) { let y = T.snowPos[i * 3 + 1] - dt * 0.9; if (y < surf(T.snowPos[i * 3])) y = 3.6; T.snowPos[i * 3 + 1] = y; }
      T.snowGeo.attributes.position.needsUpdate = true;
    }
    // melt water runs off the ablation zone into the sea
    const mx = (xe + XG) / 2;
    T.meltA.group.position.set(mx, surf(mx) + 0.08, 1.2);
    T.meltA.group.rotation.z = -Math.atan2(surf(mx) - surf(XG), XG - mx) * 0.9;
    T.meltA.setLength(Math.min(2.2, s.melt / 400));
    T.aMelt.position.set(mx, surf(mx) + 0.55, 1.5);
    // shelf shrinks as it melts; icebergs calve and drift off at a rate ∝ calving
    const frac = s.shelfLeft / SHELF_GT;
    T.shelf.scale.x = Math.max(1e-3, frac); T.shelf.visible = frac > 0;
    const front = XG + (XF - XG) * frac;
    T.aCalve.position.set(front + 0.55, 0.55, 1.2);
    T.bergs.forEach((b, i) => {
      const ph = (b.userData.phase + T.t * (s.calving / 900)) % 1;
      b.visible = s.calving > 0 && frac > 0;
      b.position.set(front + 0.25 + ph * 1.6, -0.18, -0.9 + (i % 2) * 1.2);
      b.rotation.y = ph * 1.4;
    });
    T.heatA.setLength(Math.min(1.4, s.heat * 0.6));
    T.heatA.group.visible = s.heat > 0;
    T.sea.material.color.setRGB(0.06 + 0.12 * Math.min(1, s.heat / 3), 0.23, 0.36 - 0.1 * Math.min(1, s.heat / 3));
    // gauge: one range step per decade of change so small numbers stay visible (not to scale with the scene)
    const tot = total(), r = RANGES.find((v) => v >= Math.abs(tot) * 1.1) ?? RANGES[RANGES.length - 1];
    T.units = GAUGE_H / r;
    const hgt = tot * T.units;
    T.fill.scale.y = Math.max(1e-4, Math.abs(hgt)); T.fill.rotation.x = hgt < 0 ? Math.PI : 0;
    T.L.acc.set(`Snowfall adds <b>+${s.acc.toFixed(0)} Gt/yr</b>`);
    T.L.melt.set(`Melt runs off <b>−${s.melt.toFixed(0)} Gt/yr</b>`);
    T.L.calve.set(`icebergs calve <b>−${s.calving.toFixed(0)} Gt/yr</b>`);
    T.L.mass.set(`ice mass change <b>${sgn(s.massGt, 0)} Gt</b>`);
    T.L.shelf.set(s.shelfMeltedGt > 0 ? `floating shelf melt <b>${sgn(slShelf(), 2)} mm</b> · same on land ${(s.shelfMeltedGt * S.mmPerGt()).toFixed(2)} mm` : `floating ice shelf <b>${SHELF_GT} Gt</b>`);
    T.L.gauge.set(`Sea level <b>${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(1)} mm</b>`);
    T.L.heat.set(`↓ heat into the ocean <b>${s.heat.toFixed(1)}×10²² J/yr</b> · water expands`);
    const v = T.view;
    T.aShelf.visible = v === 'shelf' || v === 'coast';
    T.aMass.visible = v === 'wide' || v === 'free';
    T.aCalve.visible = true;
    T.aEla.visible = v === 'wide' || v === 'free';
    T.aHeat.visible = s.heat > 0 && (v === 'ocean' || v === 'free');
  }

  // ------------------------------------------------------------------ plot: our own model (sea level vs years) or the lecture budget
  function buildPlot(host) {
    dom.plotHost = host;
    if (s.mode === 'lecture') {
      const b = S.budget(S.LECTURE_BUDGET), parts = [['Greenland', S.LECTURE_BUDGET.greenland, '#bfe6ff'], ['Antarctica', S.LECTURE_BUDGET.antarctica, '#7fb6ff'], ['Glaciers', b.glaciers, '#9fe3cf'], ['Thermal expansion', b.thermosteric, '#ff7a4d']];
      const W = 360, X = (v) => 34 + (v / 4) * (W - 48);
      let x = 0;
      const bars = parts.map(([n, v, c]) => { const r = `<rect x="${X(x)}" y="30" width="${X(x + v) - X(x)}" height="26" fill="${c}"><title>${n} ${v.toFixed(1)} mm/yr</title></rect>`; x += v; return r; }).join('');
      const keys = parts.map(([n, v, c]) => `<span><i style="border-top-color:${c}"></i>${n} ${v.toFixed(1)}</span>`).join('');
      host.innerHTML = `<figcaption><b>Sea-level rise since the 1990s</b>, mm/yr <span class="tag data">lecture</span></figcaption>
        <svg class="chart" viewBox="0 0 ${W} 92" role="img" aria-label="Lecture budget: 3.2 mm per year = Greenland 0.4 + Antarctica 0.3 + glaciers 0.6 + thermal expansion ${b.thermosteric.toFixed(1)}; dot: this model's current rate.">
        ${bars}<g class="axes">${[0, 1, 2, 3, 4].map((t) => `<text x="${X(t)}" y="74" text-anchor="middle">${t}</text>`).join('')}<text x="${X(3.2)}" y="24" text-anchor="middle">3.2 total</text></g>
        <g class="marker"><circle r="4" cx="${X(Math.max(0, Math.min(4, rate())))}" cy="43"></circle></g></svg>
        <div class="keyline">${keys}<span><i class="dot"></i>model now</span></div>`;
      plot = { lecture: true, svg: host.querySelector('svg') };
      plotKey = 'lecture';
      return;
    }
    const st = { ...s.seg.snap }, ts = [], ys = [];
    for (let i = 0; i <= 40; i++) { const t = (PLOT_YEARS * i) / 40; if (i) advanceState(st, PLOT_YEARS / 40); ts.push(t); ys.push(totalOf(st)); }
    const m = Math.max(...ys.map(Math.abs), Math.abs(total())), top = RANGES.find((v) => v >= m) ?? m;
    const lo = Math.min(...ys) < -1e-9, hi = Math.max(...ys) > 1e-9;
    const yTicks = lo && hi ? [-top, 0, top] : lo ? [-top, -top / 2, 0] : [0, top / 2, top];
    host.innerHTML = `<figcaption><b>Sea level</b> change (mm) vs model years <span class="tag model">model</span></figcaption><div id="is-chart"></div>
      <div class="keyline"><span><i></i>${sgn(rate(), 2)} mm/yr at these settings</span><span><i class="dot"></i>now</span></div>`;
    plot = lineChart(host.querySelector('#is-chart'), [{ x: ts, y: ys, cls: 'pub' }],
      { yTicks, xTicks: [0, 20, 40], yLabel: 'sea level (mm) against years', ariaLabel: `Sea level change over the next ${PLOT_YEARS} model years at a mass balance of ${balance().toFixed(0)} Gt per year and ocean heat uptake ${s.heat.toFixed(1)}×10²² J per year: ${sgn(rate(), 2)} mm per year.` });
    plotKey = segKey();
    syncPlot();
  }
  const segKey = () => `${s.mode}|${s.seg.t0}|${s.acc}|${s.melt}|${s.calving}|${s.heat}|${s.shelfMelting}`;
  function syncPlot() {
    if (!plot || !dom.plotHost) return;
    if (s.mode === 'lecture') {
      if (plotKey !== 'lecture') { buildPlot(dom.plotHost); return; }
      const c = plot.svg.querySelector('.marker circle'); if (c) c.setAttribute('cx', String(34 + (Math.max(0, Math.min(4, rate())) / 4) * 312));
      return;
    }
    if (plotKey !== segKey()) { buildPlot(dom.plotHost); return; }
    plot.setMarker(Math.min(PLOT_YEARS, s.year - s.seg.t0), total());
  }

  // ------------------------------------------------------------------ DOM
  function sync(dt = 0) {
    update3D(dt);
    const ramping = Object.keys(s.goal).length > 0;
    if (!ramping && (s.year - s.seg.t0 > PLOT_YEARS || s.seg.snap.acc !== s.acc || s.seg.snap.melt !== s.melt || s.seg.snap.calving !== s.calving || s.seg.snap.heat !== s.heat || s.seg.snap.shelfMelting !== s.shelfMelting)) newSegment();
    syncPlot();
    if (!dom.acc) { if (dom.fallback) drawFallback(); return; }
    for (const k of ['acc', 'melt', 'calving', 'heat']) if (document.activeElement !== dom[k]) dom[k].value = String(s[k]);
    dom.accv.textContent = `${s.acc.toFixed(0)} Gt/yr`;
    dom.meltv.textContent = `${s.melt.toFixed(0)} Gt/yr`;
    dom.calvingv.textContent = `${s.calving.toFixed(0)} Gt/yr`;
    dom.heatv.textContent = `${s.heat.toFixed(1)}×10²² J/yr`;
    dom.acc.setAttribute('aria-valuetext', `${s.acc} gigatonnes of snowfall per year`);
    dom.melt.setAttribute('aria-valuetext', `${s.melt} gigatonnes of surface melt per year`);
    dom.calving.setAttribute('aria-valuetext', `${s.calving} gigatonnes of calving per year`);
    dom.heat.setAttribute('aria-valuetext', `${s.heat} times ten to the 22 joules of ocean heat uptake per year`);
    dom.year.textContent = `${Math.floor(s.year)}`;
    dom.shelf.setAttribute('aria-pressed', String(s.shelfMelting));
    dom.shelf.textContent = s.shelfLeft <= 0 ? 'Shelf melted' : s.shelfMelting ? 'Shelf melting…' : 'Melt ice shelf';
    const tot = total();
    dom.chips.innerHTML = `<span class="chip big">sea level<b>${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(2)} mm</b></span><span class="chip">rate<b>${sgn(rate(), 2)} mm/yr</b></span>` +
      `<span class="chip">balance<b>${sgn(balance(), 0)} Gt/yr</b></span><span class="chip">ΔM<b>${sgn(s.massGt, 0)} Gt</b></span>`;
    if (dom.fallback) drawFallback();
  }

  function buildControls(bar) {
    dom.bar = bar;
    bar.innerHTML = `
      <div class="row">
        <button class="play" id="is-play" type="button" aria-label="Pause model time">❚❚</button>
        <div class="yearbox" aria-hidden="true"><div class="y" id="is-year">0</div><div class="s">model years</div></div>
        <div class="slider"><label for="is-acc"><span>Snowfall</span><b id="is-accv"></b></label>
          <input id="is-acc" type="range" min="0" max="1000" step="10" value="${s.acc}"></div>
        <div class="slider"><label for="is-melt"><span>Surface melt</span><b id="is-meltv"></b></label>
          <input id="is-melt" type="range" min="0" max="1000" step="10" value="${s.melt}"></div>
      </div>
      <div class="row">
        <div class="slider"><label for="is-calving"><span>Calving</span><b id="is-calvingv"></b></label>
          <input id="is-calving" type="range" min="0" max="600" step="10" value="${s.calving}"></div>
        <div class="slider"><label for="is-heat"><span>Ocean heat uptake</span><b id="is-heatv"></b></label>
          <input id="is-heat" type="range" min="0" max="3" step="0.1" value="${s.heat}"></div>
        <button class="choice" type="button" id="is-shelf" aria-pressed="false">Melt ice shelf</button>
        <div class="readouts" id="is-chips"></div>
      </div>`;
    const q = (id) => bar.querySelector(id);
    Object.assign(dom, { acc: q('#is-acc'), accv: q('#is-accv'), melt: q('#is-melt'), meltv: q('#is-meltv'), calving: q('#is-calving'), calvingv: q('#is-calvingv'), heat: q('#is-heat'), heatv: q('#is-heatv'), shelf: q('#is-shelf'), year: q('#is-year'), chips: q('#is-chips'), play: q('#is-play') });
    for (const k of ['acc', 'melt', 'calving', 'heat']) dom[k].addEventListener('input', () => { delete s.goal[k]; s[k] = Number(dom[k].value); sync(); });
    dom.shelf.addEventListener('click', () => meltShelf());
    dom.play.addEventListener('click', () => togglePlay());
    togglePlay(s.playing); sync();
  }
  function meltShelf() {
    if (s.shelfLeft <= 0) { s.shelfLeft = SHELF_GT; s.shelfMeltedGt = 0; }
    s.shelfMelting = true;
    app.announce('The floating ice shelf melts. Watch the sea-level gauge: it barely moves.');
    sync();
  }
  function togglePlay(force) {
    s.playing = force ?? !s.playing;
    if (dom.play) { dom.play.textContent = s.playing ? '❚❚' : '▶'; dom.play.setAttribute('aria-label', s.playing ? 'Pause model time' : 'Run model time'); }
  }

  function drawFallback() {
    const host = dom.fallback; if (!host) return;
    const tot = total(), gh = Math.max(-60, Math.min(60, tot * 4));
    host.innerHTML = `<svg viewBox="0 0 400 240" width="520" role="img" aria-label="Ice sheet cross-section: snowfall ${s.acc.toFixed(0)} Gt per year, melt ${s.melt.toFixed(0)}, calving ${s.calving.toFixed(0)}, mass balance ${balance().toFixed(0)} Gt per year. Sea level ${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(2)} mm since the start (ice sheet ${slIce().toFixed(2)}, floating shelf ${slShelf().toFixed(3)}, thermal expansion ${slThermo().toFixed(2)} mm).">
      <rect width="400" height="240" rx="14" fill="#04060a"/>
      <path d="M0 150 L120 160 L230 190 L400 205 L400 240 L0 240Z" fill="#4a3f36"/>
      <path d="M10 152 Q40 60 120 80 Q200 110 230 150 L230 188 L120 160 L10 152Z" fill="#eef6ff"/>
      <rect x="230" y="140" width="${80 * (s.shelfLeft / SHELF_GT)}" height="14" fill="#dcecff"/>
      <rect x="230" y="150" width="170" height="55" fill="#0f3a5c" opacity=".7"/>
      <rect x="360" y="${150 - Math.max(0, gh)}" width="10" height="${Math.abs(gh) || 1}" fill="#3fd0c0"/>
      <text x="200" y="28" fill="#efe9df" font-size="12" text-anchor="middle">balance ${sgn(balance(), 0)} Gt/yr · sea level ${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(2)} mm</text>
    </svg>`;
  }

  return {
    id: 'icesheet', num: 7, label: 'Ice sheet & sea level', color: 'var(--glacier)',
    modelMeta: [meta],
    buildControls, buildPlot,
    sources: () => `<ul class="small"><li>Sea-level equivalent Δh = Δm/(ρ<sub>w</sub>A<sub>o</sub>), A<sub>o</sub> = 0.7·4πR<sub>E</sub>² = ${(S.A_O / 1e14).toFixed(2)}×10¹⁴ m², ρ<sub>w</sub> = ${S.RHO_W} kg m⁻³ → 1000 Gt ≈ ${(1000 * S.mmPerGt()).toFixed(2)} mm: lecture 05 Cryosphere, slide 13 (rounded there to 3 mm).</li><li>Grounded vs floating ice (grounding line): 05 Cryosphere, slide 10. Floating-ice melt uses Archimedes with ρ<sub>sea</sub> = ${S.RHO_SEA} kg m⁻³ (fresh-water dilution only).</li><li>Thermosteric rise Δh = αΔH/(ρc<sub>p</sub>A<sub>o</sub>), α = ${S.ALPHA} K⁻¹, c<sub>p</sub> = ${S.CP} J kg⁻¹ K⁻¹ (same values as chapters 2 and 4), and the 1990s budget 3.2 mm yr⁻¹ (Greenland 0.4, Antarctica 0.3, glaciers 0.6, remainder thermosteric): 04 Ocean thermodynamics, slide 5.</li><li>Illustrative, not observed: slider ranges (about Greenland-sized), the ${SHELF_GT} Gt shelf, its melt speed, the equilibrium-line position and the ice profile. Heights are not to scale; the gauge range adapts (shown in the label).</li></ul>`,
    chainValues: () => [`+${s.acc.toFixed(0)} Gt/yr`, `−${(s.melt + s.calving).toFixed(0)} Gt/yr`, `${sgn(balance(), 0)} Gt/yr`, `${sgn(rate(), 2)} mm/yr`, `${total() >= 0 ? '+' : '−'}${Math.abs(total()).toFixed(1)} mm`],
    applyBeat(id) {
      const go = (o) => { for (const [k, v] of Object.entries(o)) s.goal[k] = v; };
      s.mode = 'model';
      if (id === '_open') { resetState(); go(DEF); fly('wide'); }
      else if (id === 'balance') { go(DEF); fly('wide'); }
      else if (id === 'melt') { go({ ...DEF, melt: 550 }); fly('coast'); }
      else if (id === 'float') { go(DEF); s.shelfLeft = SHELF_GT; s.shelfMeltedGt = 0; s.shelfMelting = true; fly('shelf'); }
      else if (id === 'expand') { go({ ...DEF, heat: 1.5 }); fly('ocean'); }
      else if (id === 'budget') { s.mode = 'lecture'; fly('wide'); }
      else if (id === '_free') { fly('wide'); }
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
      for (const [k, v] of Object.entries(s.goal)) {
        const step = (k === 'heat' ? RAMP / 400 : RAMP) * dt, d = v - s[k];
        s[k] = app.reducedMotion || Math.abs(d) <= step ? v : s[k] + Math.sign(d) * step;
        if (s[k] === v) delete s.goal[k];
      }
      if (s.playing) advance(dt * YEARS_PER_SECOND);
      sync(dt);
      if (!three) return;
      three.controls.update();
      app.renderer.render(three.scene, three.camera);
      three.labels.update(three.camera, app.renderer.domElement);
    },
    resize(w, h) {
      if (!three) return;
      three.camera.aspect = w / h; three.camera.fov = w < 700 ? 58 : 36;
      app.frame(three.camera, w, h);
    },
    reset() {
      Object.assign(s, DEF, { goal: {}, mode: 'model' }); resetState();
      newSegment(); togglePlay(true); fly('wide'); sync();
      app.announce('Ice sheet reset: balanced sheet, sea level back to zero.');
    },
    onKey(e) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { delete s.goal.melt; s.melt = Math.max(0, Math.min(1000, s.melt + (e.key === 'ArrowRight' ? 10 : -10))); sync(); return true; }
      if (e.key === ' ') { togglePlay(); return true; }
      return false;
    },
    fallback2D(host) { dom.fallback = host; drawFallback(); },
    textView() {
      const b = S.budget(S.LECTURE_BUDGET);
      const rows = [
        ['Snowfall (accumulation)', s.acc.toFixed(0), 'Gt per year (illustrative)'], ['Surface melt (ablation)', s.melt.toFixed(0), 'Gt per year'], ['Calving', s.calving.toFixed(0), 'Gt per year'],
        ['Mass balance', sgn(balance(), 0), 'Gt per year (snowfall − melt − calving)'], ['Ice mass change', sgn(s.massGt, 0), 'Gt since start'],
        ['Sea level from the ice sheet', sgn(slIce(), 3), 'mm (1000 Gt ≈ 2.8 mm)'], ['Sea level from the floating shelf', sgn(slShelf(), 3), `mm (${s.shelfMeltedGt.toFixed(0)} Gt melted)`],
        ['Thermal expansion', sgn(slThermo(), 3), `mm (${(s.heatJ / 1e22).toFixed(1)}×10²² J taken up)`], ['Sea level (total)', sgn(total(), 3), 'mm since start'],
        ['Lecture budget since 1990s', '3.2', `mm/yr: Greenland 0.4, Antarctica 0.3, glaciers 0.6, thermal expansion ${b.thermosteric.toFixed(1)}`], ['Model time', s.year.toFixed(0), 'years'],
      ].map((r) => `<tr><th scope="row">${r[0]}</th><td>${r[1]}</td><td style="text-align:left">${r[2]}</td></tr>`).join('');
      return `<h2>Chapter 7 in words and numbers</h2><p>Toy model. Snow builds the ice sheet; melt and calving remove ice. Ice lost from land adds water to the ocean: 1000 Gt raise the sea about 2.8 mm. Floating ice is already in the sea, so melting it barely matters. Warmer ocean water expands and raises the sea too.</p>
        <table class="data"><caption>Current state</caption><thead><tr><th scope="col">Quantity</th><th scope="col">Value</th><th scope="col" style="text-align:left">Unit / note</th></tr></thead><tbody>${rows}</tbody></table>`;
    },
    debug: () => ({ acc: s.acc, melt: s.melt, calving: s.calving, heat: s.heat, year: s.year, massGt: s.massGt, balance: balance(), shelfGt: SHELF_GT, shelfLeft: s.shelfLeft, shelfMeltedGt: s.shelfMeltedGt, heatJ: s.heatJ, slIce: slIce(), slShelf: slShelf(), slThermo: slThermo(), total: total(), rate: rate(), mode: s.mode, playing: s.playing,
      gaugeMm: three ? (three.fill.rotation.x ? -1 : 1) * (three.fill.scale.y <= 1e-4 ? 0 : three.fill.scale.y) / three.units : null,
      divideScreen: three ? (() => { const v = new THREE.Vector3(XD, surf(XD), 0).project(three.camera), r = app.renderer.domElement.getBoundingClientRect(); const x = r.left + (v.x + 1) / 2 * r.width, y = r.top + (1 - v.y) / 2 * r.height; return { x, y, onStage: y >= r.top && y <= r.bottom }; })() : null }),
    api: {
      set(o) {
        if (o.reset) resetState();
        for (const k of ['acc', 'melt', 'calving', 'heat']) if (o[k] !== undefined) { delete s.goal[k]; s[k] = o[k]; }
        newSegment(); sync();
      },
      run(years) { advance(years); sync(); },
      pause() { togglePlay(false); },
      meltShelf() { meltShelf(); },
    },
  };

  function fly(k) { if (three) { three.view = k; app.fly(three.camera, three.controls, CAMS[k]); } }
}

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
