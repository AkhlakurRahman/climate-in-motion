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
  const rect = (id) => { const e = document.getElementById(id); if (!e) return null; const r = e.getBoundingClientRect(); return r.width ? { left: r.left - h.left, right: r.right - h.left, top: r.top - h.top, bottom: r.bottom - h.top } : null; };
  return { chain: rect('chain'), dock: rect('controlbar') };
}

/**
 * Position label elements at their projected anchors (host pixels), then resolve collisions.
 * entries: [{ el, x, y }] in priority order; el must already be displayed (or display:none to skip).
 */
export function placeLabels(host, entries, width) {
  const { chain, dock } = keepOut(host);
  const placed = [];
  for (const { el, x: ax, y: ay } of entries) {
    if (el.hidden || el.style.display === 'none') continue;
    const ew = el.offsetWidth || 0, eh = el.offsetHeight || 0;
    if (!ew) continue;
    const x = Math.max(ew / 2 + PAD, Math.min(width - ew / 2 - PAD, ax));
    let y = ay; // anchor; the box spans y − 1.4·eh … y − 0.4·eh (CSS translate)
    const box = (yy) => ({ left: x - ew / 2, right: x + ew / 2, top: yy - 1.4 * eh, bottom: yy - 0.4 * eh });
    const lo = chain && overlapX(box(y), chain) ? chain.bottom + PAD + 1.4 * eh : -Infinity; // highest allowed anchor
    const hi = dock && overlapX(box(y), dock) ? dock.top - PAD + 0.4 * eh : Infinity;        // lowest allowed anchor
    y = Math.max(lo, Math.min(hi, y));
    for (let pass = 0; pass < placed.length + 1; pass++) {
      const hit = placed.find((p) => overlap(box(y), p));
      if (!hit) break;
      const down = hit.bottom + PAD + 1.4 * eh, up = hit.top - PAD + 0.4 * eh;
      y = down <= hi && (Math.abs(down - y) <= Math.abs(up - y) || up < lo) ? down : up;
    }
    const ok = y >= lo - 0.5 && y <= hi + 0.5 && !placed.some((p) => overlap(box(y), p));
    el.style.visibility = ok ? '' : 'hidden';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    if (ok) placed.push(box(y));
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
        if (!it.object3d.visible) { it.el.style.display = 'none'; continue; }
        it.object3d.getWorldPosition(v).add(it.offset).project(camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        it.el.style.display = off ? 'none' : '';
        if (!off) entries.push({ el: it.el, x: (v.x * 0.5 + 0.5) * w, y: (-v.y * 0.5 + 0.5) * h });
      }
      placeLabels(host, entries, w);
    },
    show(on) { for (const it of items) it.el.hidden = !on; },
    dispose() { for (const it of items) it.el.remove(); items.length = 0; },
  };
}
