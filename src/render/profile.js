// Vertical profile chart (oceanographic convention: depth increases downward) with a live state dot.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent?.appendChild(e); return e; };

export function profileChart(container, { xs, zs, xRange, zMax, xTicks = [], zTicks = [], xLabel = '', ariaLabel = '', width = 280, height = 190 }) {
  container.innerHTML = '';
  const pad = [18, 10, 24, 40];
  const [pt, pr, pb, pl] = pad;
  const X = (x) => pl + ((x - xRange[0]) / (xRange[1] - xRange[0])) * (width - pl - pr);
  const Z = (z) => pt + (z / zMax) * (height - pt - pb);
  const svg = el('svg', { viewBox: `0 0 ${width} ${height}`, class: 'chart', role: 'img', 'aria-label': ariaLabel });
  container.appendChild(svg);
  const axes = el('g', { class: 'axes' }, svg);
  for (const z of zTicks) { el('line', { x1: pl, x2: width - pr, y1: Z(z), y2: Z(z), class: 'grid' }, axes); el('text', { x: pl - 5, y: Z(z) + 3.5, 'text-anchor': 'end' }, axes).textContent = `${z} m`; }
  for (const x of xTicks) el('text', { x: X(x), y: height - 8, 'text-anchor': 'middle' }, axes).textContent = x;
  if (xLabel) el('text', { x: width - pr, y: 11, 'text-anchor': 'end', class: 'ylabel' }, axes).textContent = xLabel;
  let d = ''; xs.forEach((x, i) => { d += (i ? 'L' : 'M') + X(x).toFixed(1) + ',' + Z(zs[i]).toFixed(1); });
  el('path', { d, class: 'line pub' }, svg);
  const vline = el('line', { class: 'line pipe', y1: pt, y2: height - pb }, svg);
  const hline = el('line', { class: 'line ghost', x1: pl, x2: width - pr }, svg);
  const marker = el('g', { class: 'marker' }, svg);
  const dot = el('circle', { r: 4 }, marker);
  return {
    svg,
    setState({ x, z, neutral }) {
      const cx = Math.max(pl, Math.min(width - pr, X(x)));
      vline.setAttribute('x1', cx); vline.setAttribute('x2', cx);
      hline.setAttribute('y1', Z(neutral)); hline.setAttribute('y2', Z(neutral));
      dot.setAttribute('cx', cx); dot.setAttribute('cy', Z(z));
    },
  };
}
