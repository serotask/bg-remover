import { erode } from './mask-ops';

/** Edge trim: transparent hisse se bahar r pixel tak, purane background jaise rang ke pixel hata do (halo). */
export function defringe(af: Float32Array, s: Uint8ClampedArray, w: number, h: number, r: number, tol: number): void {
  const n = w * h, depth = new Uint8Array(n), srcIdx = new Int32Array(n), q = new Int32Array(n);
  const t2 = tol * tol, st = Math.max(14, tol * 0.3), st2 = st * st;
  let hd = 0, tl = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (af[i] >= 0.5) continue;
    if ((x > 0 && af[i - 1] >= 0.5) || (x < w - 1 && af[i + 1] >= 0.5) || (y > 0 && af[i - w] >= 0.5) || (y < h - 1 && af[i + w] >= 0.5)) {
      depth[i] = 1; srcIdx[i] = i; q[tl++] = i;
    }
  }
  while (hd < tl) {
    const c = q[hd++], d = depth[c]; if (d > r) continue;
    const x = c % w, y = (c / w) | 0, si = srcIdx[c] * 4;
    const nb = [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, y > 0 ? c - w : -1, y < h - 1 ? c + w : -1];
    for (const k of nb) {
      if (k < 0 || depth[k] || af[k] < 0.5) continue;
      const dr = s[k * 4] - s[si], dg = s[k * 4 + 1] - s[si + 1], db = s[k * 4 + 2] - s[si + 2];
      const pr = s[k * 4] - s[c * 4], pg = s[k * 4 + 1] - s[c * 4 + 1], pb = s[k * 4 + 2] - s[c * 4 + 2];
      if (dr * dr + dg * dg + db * db <= t2 && pr * pr + pg * pg + pb * pb <= st2) {
        af[k] = 0; depth[k] = d + 1; srcIdx[k] = srcIdx[c]; q[tl++] = k;
      } else depth[k] = 255;
    }
  }
}

/** Semi-transparent kinaron par purane background ka rang utaar ke paas ke pakke pixel ka rang lagao. */
export function decontaminate(af: Float32Array, o: Uint8ClampedArray, w: number, h: number): void {
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = af[i]; if (a <= 0.02 || a >= 0.95) continue;
    let f = -1;
    for (let r = 1; r <= 4 && f < 0; r++) for (let dy = -r; dy <= r && f < 0; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const xx = x + dx; if (xx < 0 || xx >= w) continue;
        const j = yy * w + xx; if (af[j] >= 0.95) { f = j; break; }
      }
    }
    if (f >= 0) { o[i * 4] = o[f * 4]; o[i * 4 + 1] = o[f * 4 + 1]; o[i * 4 + 2] = o[f * 4 + 2]; }
  }
}

/** Subject ke andar bane chhote chhed (jo bahar se jude nahi) bhar do. */
export function fillHoles(af: Float32Array, w: number, h: number, maxArea: number): void {
  const n = w * h, seen = new Uint8Array(n), q = new Int32Array(n);
  const flood = (s0: number, mark: number): number[] => {
    let hd = 0, tl = 0; q[tl++] = s0; seen[s0] = mark;
    const pts: number[] = [];
    while (hd < tl) {
      const c = q[hd++]; pts.push(c);
      const x = c % w, y = (c / w) | 0;
      if (x > 0 && !seen[c - 1] && af[c - 1] < 0.5) { seen[c - 1] = mark; q[tl++] = c - 1; }
      if (x < w - 1 && !seen[c + 1] && af[c + 1] < 0.5) { seen[c + 1] = mark; q[tl++] = c + 1; }
      if (y > 0 && !seen[c - w] && af[c - w] < 0.5) { seen[c - w] = mark; q[tl++] = c - w; }
      if (y < h - 1 && !seen[c + w] && af[c + w] < 0.5) { seen[c + w] = mark; q[tl++] = c + w; }
    }
    return pts;
  };
  for (let x = 0; x < w; x++) for (const s0 of [x, (h - 1) * w + x]) if (!seen[s0] && af[s0] < 0.5) flood(s0, 2);
  for (let y = 0; y < h; y++) for (const s0 of [y * w, y * w + w - 1]) if (!seen[s0] && af[s0] < 0.5) flood(s0, 2);
  for (let i = 0; i < n; i++) {
    if (!seen[i] && af[i] < 0.5) { const pts = flood(i, 1); if (pts.length <= maxArea) for (const c of pts) af[c] = 1; }
  }
}

/** Kinare ke band mein har pixel ko "foreground + purana background" ka mix maan ke asli alpha nikaalo. */
export function unmix(af: Float32Array, s: Uint8ClampedArray, w: number, h: number, R: number): void {
  const n = w * h, bgm = new Uint8Array(n), inv = new Uint8Array(n);
  for (let i = 0; i < n; i++) { bgm[i] = af[i] < 0.05 ? 1 : 0; inv[i] = bgm[i] ? 0 : 1; }
  const inner = erode(inv, w, h, R);
  const near = (x: number, y: number, arr: Uint8Array, maxR: number): number => {
    for (let r = 1; r <= maxR; r++) for (let dy = -r; dy <= r; dy++) {
      const yy = y + dy; if (yy < 0 || yy >= h) continue;
      const step = Math.abs(dy) === r ? 1 : 2 * r;
      for (let dx = -r; dx <= r; dx += step) { const xx = x + dx; if (xx < 0 || xx >= w) continue; if (arr[yy * w + xx]) return yy * w + xx; }
    }
    return -1;
  };
  const out = af.slice();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (bgm[i] || inner[i]) continue;
    const b = near(x, y, bgm, R + 2), f = near(x, y, inner, 2 * R + 4); if (b < 0 || f < 0) continue;
    const dr = s[f * 4] - s[b * 4], dg = s[f * 4 + 1] - s[b * 4 + 1], db = s[f * 4 + 2] - s[b * 4 + 2], den = dr * dr + dg * dg + db * db;
    if (den < 1600) continue;
    const a2 = ((s[i * 4] - s[b * 4]) * dr + (s[i * 4 + 1] - s[b * 4 + 1]) * dg + (s[i * 4 + 2] - s[b * 4 + 2]) * db) / den;
    const pr = s[i * 4] - s[b * 4], pg = s[i * 4 + 1] - s[b * 4 + 1], pb = s[i * 4 + 2] - s[b * 4 + 2];
    if (pr * pr + pg * pg + pb * pb - a2 * a2 * den > 900) continue;
    const tt = Math.min(1, Math.max(0, (a2 - 0.12) / 0.76));
    out[i] = Math.min(af[i], tt);
  }
  af.set(out);
}

/**
 * Model jahan adhura (patchy) mask de, wahan rang ke hisaab se body ka chhoota hissa jodo
 * (pakke foreground se jude hisse mein, aur foreground jaise rang wale pixels).
 */
export function completeMask(m: Float32Array, s: Uint8ClampedArray, w: number, h: number): void {
  const n = w * h, fgH = new Float32Array(4096), bgH = new Float32Array(4096);
  let nf = 0, nb = 0;
  const bin = (i: number): number => ((s[i * 4] >> 4) << 8) | ((s[i * 4 + 1] >> 4) << 4) | (s[i * 4 + 2] >> 4);
  for (let i = 0; i < n; i++) {
    if (m[i] > 0.9) { fgH[bin(i)]++; nf++; } else if (m[i] < 0.05) { bgH[bin(i)]++; nb++; }
  }
  if (nf < 500 || nb < 500) return;
  const q = (i: number): number => { const b = bin(i), f = (fgH[b] + 0.5) / nf, g = (bgH[b] + 0.5) / nb; return f / (f + g); };
  const seen = new Uint8Array(n), queue = new Int32Array(n);
  let hd = 0, tl = 0;
  for (let i = 0; i < n; i++) if (m[i] > 0.9) { seen[i] = 1; queue[tl++] = i; }
  const added: number[] = [], old: number[] = [];
  const add = (k: number): void => {
    if (!seen[k] && m[k] > 0.03 && m[k] <= 0.9 && q(k) > 0.6) { seen[k] = 1; added.push(k); old.push(m[k]); m[k] = Math.max(m[k], 0.95); queue[tl++] = k; }
  };
  while (hd < tl) {
    const c = queue[hd++], x = c % w, y = (c / w) | 0;
    if (x > 0) add(c - 1); if (x < w - 1) add(c + 1); if (y > 0) add(c - w); if (y < h - 1) add(c + w);
  }
  // Bahut bada hissa judne lage (jaise poster ke cards) to ye body ka chhoota hissa nahi, wapas kar do.
  if (added.length > 0.06 * n) for (let j = 0; j < added.length; j++) m[added[j]] = old[j];
}
