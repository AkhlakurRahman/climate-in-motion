// Equirectangular raster of one anomaly frame + coastlines. Used as globe texture and as the 2D map.
import { anomalyColor } from '../science/colormap.js';
import { GRID } from '../science/projection.js';

export function drawAnomalyMap(canvas, frame, coast, { coastColor = 'rgba(12,16,28,0.85)', coastWidth = null } = {}) {
  const W = canvas.width, H = canvas.height;
  const ctx = canvas.getContext('2d');
  const cw = W / GRID.nlon, ch = H / GRID.nlat;
  // 1. cells, painted at native resolution then scaled up without smoothing (no invented detail)
  const small = document.createElement('canvas');
  small.width = GRID.nlon; small.height = GRID.nlat;
  const sctx = small.getContext('2d');
  const img = sctx.createImageData(GRID.nlon, GRID.nlat);
  for (let i = 0; i < frame.length; i++) {
    const [r, g, b] = anomalyColor(frame[i]);
    img.data[4 * i] = r; img.data[4 * i + 1] = g; img.data[4 * i + 2] = b; img.data[4 * i + 3] = 255;
  }
  sctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(small, 0, 0, W, H);
  // 2. hatch missing cells so "no data" is not encoded by colour alone
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = Math.max(1, cw / 8);
  ctx.beginPath();
  for (let r = 0; r < GRID.nlat; r++) {
    for (let c = 0; c < GRID.nlon; c++) {
      if (!Number.isNaN(frame[r * GRID.nlon + c])) continue;
      const x = c * cw, y = r * ch;
      ctx.moveTo(x, y + ch); ctx.lineTo(x + cw, y);
      ctx.moveTo(x, y + ch / 2); ctx.lineTo(x + cw / 2, y);
      ctx.moveTo(x + cw / 2, y + ch); ctx.lineTo(x + cw, y + ch / 2);
    }
  }
  ctx.stroke();
  ctx.restore();
  // 3. coastlines
  ctx.save();
  ctx.strokeStyle = coastColor;
  ctx.lineWidth = coastWidth ?? Math.max(1, W / 900);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  const X = (lon) => ((lon + 180) / 360) * W, Y = (lat) => ((90 - lat) / 180) * H;
  for (const line of coast) {
    for (let k = 0; k < line.length; k += 2) {
      const lon = line[k], lat = line[k + 1];
      if (k === 0 || Math.abs(lon - line[k - 2]) > 180) ctx.moveTo(X(lon), Y(lat));
      else ctx.lineTo(X(lon), Y(lat));
    }
  }
  ctx.stroke();
  ctx.restore();
  return canvas;
}

// Cheap content fingerprint used by tests to prove the texture changes with the year.
export function canvasFingerprint(canvas) {
  const ctx = canvas.getContext('2d');
  const d = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  let h = 2166136261;
  for (let i = 0; i < d.length; i += 97) { h ^= d[i]; h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16);
}
