// HTML labels pinned to 3D objects (crisp text, screen-reader friendly, no font textures).
// Labels are kept readable: they never sit under the cause→effect chain or the control dock and
// never on top of each other. A label is nudged vertically into free space, or hidden if none is left.
import * as THREE from 'three';

const PAD = 4;
const overlapX = (a, b) => a.left < b.right && b.left < a.right;
const overlap = (a, b) => overlapX(a, b) && a.top < b.bottom && b.top < a.bottom;

/** Screen rects (host coordinates) that labels must keep clear of. */
function keepOut(host) {
  const h = host.getBoundingClientRect();
  const box = (e) => { if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width ? { left: r.left - h.left, right: r.right - h.left, top: r.top - h.top, bottom: r.bottom - h.top } : null; };
  const rect = (id) => box(document.getElementById(id));
  // the live plot, the active story card and the notice are obstacles too: labels step around them
  // (on phones the story card scrolls underneath the pinned stage, so it is no obstacle there)
  const card = window.innerWidth >= 900 ? box(document.querySelector('.beat.active .card')) : null;
  const obstacles = [rect('plot'), rect('notice'), card].filter(Boolean);
  return { chain: rect('chain'), dock: rect('controlbar'), obstacles };
}

/**
 * Position label elements at their projected anchors (host pixels), then resolve collisions.
 * entries: [{ el, x, y }] in priority order; el must already be displayed (or display:none to skip).
 */
export function placeLabels(host, entries, width) {
  const { chain, dock, obstacles } = keepOut(host);
  const placed = [...obstacles];
  // labels that explain an arrow or object (class "key") claim space first; decorative ones yield
  const order = [...entries].sort((a, b) => Number(b.el.classList?.contains('key')) - Number(a.el.classList?.contains('key')));
  for (const { el, x: ax, y: ay } of order) {
    if (el.hidden || el.style.display === 'none') continue;
    const ew = el.offsetWidth || 0, eh = el.offsetHeight || 0;
    if (!ew) continue;
    const clampX = (x) => Math.max(ew / 2 + PAD, Math.min(width - ew / 2 - PAD, x));
    const box = (x, yy) => ({ left: x - ew / 2, right: x + ew / 2, top: yy - 1.4 * eh, bottom: yy - 0.4 * eh }); // CSS translate(−50 %, −140 %)
    // try the anchor first, then side-steps of about half and one label width (keeps the label next to its object)
    let best = null;
    for (const dx of [0, 0.6, -0.6, 1.1, -1.1]) {
      const x = clampX(ax + dx * ew);
      let y = ay;
      const lo = chain && overlapX(box(x, y), chain) ? chain.bottom + PAD + 1.4 * eh : -Infinity; // highest allowed anchor
      const hi = dock && overlapX(box(x, y), dock) ? dock.top - PAD + 0.4 * eh : Infinity;        // lowest allowed anchor
      y = Math.max(lo, Math.min(hi, y));
      for (let pass = 0; pass < placed.length + 1; pass++) {
        const hit = placed.find((p) => overlap(box(x, y), p));
        if (!hit) break;
        const down = hit.bottom + PAD + 1.4 * eh, up = hit.top - PAD + 0.4 * eh;
        y = down <= hi && (Math.abs(down - y) <= Math.abs(up - y) || up < lo) ? down : up;
      }
      const ok = y >= lo - 0.5 && y <= hi + 0.5 && y - 1.4 * eh >= -0.5 && !placed.some((p) => overlap(box(x, y), p));
      if (ok) { best = { x, y }; break; }
    }
    el.style.visibility = best ? '' : 'hidden';
    if (best) { el.style.left = `${best.x}px`; el.style.top = `${best.y}px`; placed.push(box(best.x, best.y)); }
  }
}

export function createLabels(host) {
  const items = [];
  const v = new THREE.Vector3();
  return {
    add(object3d, { text = '', cls = '', offset = [0, 0, 0] } = {}) {
      const el = document.createElement('div');
      el.className = `label3d ${cls}`;
      el.innerHTML = text;
      el.setAttribute('aria-hidden', 'true');
      host.appendChild(el);
      const it = { object3d, el, offset: new THREE.Vector3(...offset) };
      items.push(it);
      return { set: (html) => { if (el.innerHTML !== html) el.innerHTML = html; }, el };
    },
    update(camera, canvas) {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const entries = [];
      for (const it of items) {
        if (!it.object3d.visible) { it.el.style.display = 'none'; it.el.dataset.want = '0'; continue; }
        it.object3d.getWorldPosition(v).add(it.offset).project(camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        it.el.style.display = off ? 'none' : '';
        it.el.dataset.want = off || it.el.hidden || !it.el.textContent.trim() ? '0' : '1'; // QA: a wanted key label must end up visible
        if (!off) entries.push({ el: it.el, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h });
      }
      placeLabels(host, entries, w);
    },
    show(on) { for (const it of items) it.el.hidden = !on; },
    dispose() { for (const it of items) it.el.remove(); items.length = 0; },
  };
}
