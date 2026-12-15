// Small dependency-free SVG line chart.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
};

/**
 * series: [{ name, x: number[], y: (number|null)[], cls }]
 * returns { svg, setMarker(x), xToValue(px) }
 */
export function lineChart(container, series, { width = 360, height = 150, pad = [26, 10, 22, 34], yLabel = '', xTicks = [], yTicks = [], ariaLabel = '' } = {}) {
  container.innerHTML = '';
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': ariaLabel });
  container.appendChild(svg);
  const [pt, pr, pb, pl] = pad;
  const xs = series.flatMap((s) => s.x), ys = series.flatMap((s) => s.y.filter((v) => v !== null && Number.isFinite(v)));
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y0 = Math.min(...ys, ...(yTicks.length ? yTicks : [])), y1 = Math.max(...ys, ...(yTicks.length ? yTicks : []));
  const X = (x) => pl + ((x - x0) / (x1 - x0 || 1)) * (width - pl - pr);
  const Y = (y) => height - pb - ((y - y0) / (y1 - y0 || 1)) * (height - pt - pb);
  const axes = el('g', { class: 'axes' }, svg);
  for (const t of yTicks) {
    el('line', { x1: pl, x2: width - pr, y1: Y(t), y2: Y(t), class: t === 0 ? 'zero' : 'grid' }, axes);
    const lab = el('text', { x: pl - 5, y: Y(t) + 3.5, 'text-anchor': 'end' }, axes); lab.textContent = (t > 0 ? '+' : t < 0 ? '−' : '') + Math.abs(t);
  }
  for (const t of xTicks) {
    const lab = el('text', { x: X(t), y: height - 6, 'text-anchor': 'middle' }, axes); lab.textContent = t;
  }
  if (yLabel) { const l = el('text', { x: pl, y: 11, class: 'ylabel' }, axes); l.textContent = yLabel; }
  for (const s of series) {
    let d = '';
    s.x.forEach((x, i) => { const y = s.y[i]; if (y === null || !Number.isFinite(y)) return; d += (d ? 'L' : 'M') + X(x).toFixed(1) + ',' + Y(y).toFixed(1); });
    el('path', { d, class: `line ${s.cls || ''}` }, svg);
  }
  const marker = el('g', { class: 'marker' }, svg);
  const vline = el('line', { y1: pt, y2: height - pb }, marker);
  const dot = el('circle', { r: 4 }, marker);
  return {
    svg,
    setMarker(x, y) { vline.setAttribute('x1', X(x)); vline.setAttribute('x2', X(x)); dot.setAttribute('cx', X(x)); dot.setAttribute('cy', Y(y ?? 0)); dot.style.display = y === undefined ? 'none' : ''; },
    xFromClient(clientX) { const r = svg.getBoundingClientRect(); const px = ((clientX - r.left) / r.width) * width; return x0 + ((px - pl) / (width - pl - pr)) * (x1 - x0); },
    X, Y,
  };
}
