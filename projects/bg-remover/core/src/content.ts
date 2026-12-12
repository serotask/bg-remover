import { box, erode } from './mask-ops';
import { Rect } from './types';

/**
 * Gradient background smooth hota hai, content (text, cards, icons) mein edges hote hain.
 * Edges ko deewar maan ke border se flood fill karo: jo hissa nahi pahuncha = content.
 */
export function computeContent(rgba: Uint8ClampedArray, w: number, h: number, sensitivity: number, rect: Rect | null): Float32Array {
  const n = w * h, g = new Float32Array(n);
  for (let i = 0; i < n; i++) g[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  const gb = box(g, w, h, 1), inv = new Uint8Array(n).fill(1);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (Math.abs(gb[i + 1] - gb[i - 1]) + Math.abs(gb[i + w] - gb[i - w]) > sensitivity) inv[i] = 0;
  }
  const er = erode(inv, w, h, Math.max(1, Math.round(Math.max(w, h) / 400)));
  const seen = new Uint8Array(n), q = new Int32Array(n);
  let hd = 0, tl = 0;
  const seed = (i: number): void => { if (er[i] && !seen[i]) { seen[i] = 1; q[tl++] = i; } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
  for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (hd < tl) {
    const c = q[hd++], x = c % w, y = (c / w) | 0;
    if (x > 0) seed(c - 1); if (x < w - 1) seed(c + 1); if (y > 0) seed(c - w); if (y < h - 1) seed(c + w);
  }
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = seen[i] ? 0 : 1;
  if (rect) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x < rect.x || x >= rect.x + rect.w || y < rect.y || y >= rect.y + rect.h) c[y * w + x] = 0;
    }
  }
  return box(c, w, h, 1);
}
