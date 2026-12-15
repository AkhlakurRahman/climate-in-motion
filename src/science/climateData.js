// Decoding and describing the embedded GISTEMP frames (see docs/DATA.md for layout).
import { cellIndex, GRID } from './projection.js';

export const MISSING = -32768;

export function decodeFrame(b64) {
  const bin = globalThis.atob(b64);
  const n = bin.length / 2;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8);
    if (v & 0x8000) v -= 0x10000;
    out[i] = v === MISSING ? NaN : v / 100;
  }
  return out;
}

export function nearestYear(years, y) {
  return years.reduce((best, c) => (Math.abs(c - y) < Math.abs(best - y) ? c : best), years[0]);
}

export function valueAt(frame, lon, lat) {
  const { row, col } = cellIndex(lon, lat);
  return frame[row * GRID.nlon + col];
}

export function signed(v, digits = 2) {
  if (v === null || v === undefined || Number.isNaN(v)) return 'no data';
  const s = Math.abs(v).toFixed(digits);
  return (v < 0 && Number(s) !== 0 ? '−' : '+') + s;
}

export function describeYear(year, st) {
  const dir = st.global >= 0 ? 'warmer' : 'cooler';
  return `In ${year} Earth's surface was on average ${signed(st.global)} K (${dir} than the 1951–1980 average). ` +
    `Arctic (north of 64°N): ${signed(st.arctic)} K. Tropics (23.5°S–23.5°N): ${signed(st.tropics)} K. ` +
    `Northern Hemisphere ${signed(st.nh)} K, Southern Hemisphere ${signed(st.sh)} K. ` +
    `${Math.round(st.coverage_area_pct)} % of Earth's area had enough measurements; grey areas had none.`;
}
