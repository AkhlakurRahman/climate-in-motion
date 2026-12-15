// Diverging colour scale for temperature anomalies (ColorBrewer RdBu, 11 classes, reversed).
// Lightness falls monotonically away from zero, so warm/cold magnitude is readable in greyscale;
// sign is also given by text labels, never by hue alone.
export const LIMIT = 4; // K, values beyond are clamped and labelled "≥ 4"
const STOPS = [
  [5, 48, 97], [33, 102, 172], [67, 147, 195], [146, 197, 222], [209, 229, 240],
  [247, 247, 247],
  [253, 219, 199], [244, 165, 130], [214, 96, 77], [178, 24, 43], [103, 0, 31],
];
export const MISSING_RGB = [92, 96, 108];
export const LEGEND_STOPS = [-4, -3, -2, -1, 0, 1, 2, 3, 4];

export function anomalyColor(t) {
  if (t === null || t === undefined || Number.isNaN(t)) return MISSING_RGB;
  const x = Math.max(-LIMIT, Math.min(LIMIT, t));
  const pos = ((x + LIMIT) / (2 * LIMIT)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(pos));
  const f = pos - i;
  const a = STOPS[i], b = STOPS[i + 1];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f));
}

export function cssColor(t) {
  const [r, g, b] = anomalyColor(t);
  return `rgb(${r}, ${g}, ${b})`;
}

export function legendGradient() {
  const parts = [];
  for (let i = 0; i <= 20; i++) {
    const t = -LIMIT + (2 * LIMIT * i) / 20;
    parts.push(`${cssColor(t)} ${(i * 5).toFixed(0)}%`);
  }
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}
