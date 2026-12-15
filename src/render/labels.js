// HTML labels pinned to 3D objects (crisp text, screen-reader friendly, no font textures).
import * as THREE from 'three';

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
      for (const it of items) {
        if (!it.object3d.visible) { it.el.style.display = 'none'; continue; }
        it.object3d.getWorldPosition(v).add(it.offset).project(camera);
        const off = v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05;
        it.el.style.display = off ? 'none' : '';
        const ew = it.el.offsetWidth || 0;
        const x = Math.max(ew / 2 + 4, Math.min(w - ew / 2 - 4, (v.x * 0.5 + 0.5) * w));
        it.el.style.left = `${x}px`;
        it.el.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
      }
    },
    show(on) { for (const it of items) it.el.hidden = !on; },
    dispose() { for (const it of items) it.el.remove(); items.length = 0; },
  };
}
