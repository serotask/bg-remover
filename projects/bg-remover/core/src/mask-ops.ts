import { BBox, Labels } from './types';

/** Box (mean) filter, prefix-sum se: O(n). */
export function box(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  const pw = new Float64Array(w + 1), ph = new Float64Array(h + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) pw[x + 1] = pw[x] + src[y * w + x];
    for (let x = 0; x < w; x++) { const a = Math.max(0, x - r), b = Math.min(w, x + r + 1); tmp[y * w + x] = (pw[b] - pw[a]) / (b - a); }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) ph[y + 1] = ph[y] + tmp[y * w + x];
    for (let y = 0; y < h; y++) { const a = Math.max(0, y - r), b = Math.min(h, y + r + 1); out[y * w + x] = (ph[b] - ph[a]) / (b - a); }
  }
  return out;
}

/** Guided filter: mask `p` ko guide image `I` ke kinaron par snap karta hai. */
export function guided(p: Float32Array, I: Float32Array, w: number, h: number, r: number, eps: number): Float32Array {
  const n = w * h, Ip = new Float32Array(n), II = new Float32Array(n);
  for (let i = 0; i < n; i++) { Ip[i] = I[i] * p[i]; II[i] = I[i] * I[i]; }
  const mI = box(I, w, h, r), mp = box(p, w, h, r), mIp = box(Ip, w, h, r), mII = box(II, w, h, r);
  const a = Ip, b = II;
  for (let i = 0; i < n; i++) {
    const cov = mIp[i] - mI[i] * mp[i], v = mII[i] - mI[i] * mI[i];
    a[i] = cov / (v + eps); b[i] = mp[i] - a[i] * mI[i];
  }
  const ma = box(a, w, h, r), mb = box(b, w, h, r), q = new Float32Array(n);
  for (let i = 0; i < n; i++) q[i] = Math.min(1, Math.max(0, ma[i] * I[i] + mb[i]));
  return q;
}

/** 4-neighbour connected components of (m > th). */
export function labelObjects(m: ArrayLike<number>, w: number, h: number, th: number): Labels {
  const n = w * h, comp = new Int32Array(n), q = new Int32Array(n);
  const sizes: number[] = [0], bbox: (BBox | null)[] = [null];
  let id = 0;
  for (let s = 0; s < n; s++) {
    if (comp[s] || m[s] <= th) continue;
    id++;
    let hd = 0, tl = 0, size = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    q[tl++] = s; comp[s] = id;
    while (hd < tl) {
      const c = q[hd++]; size++;
      const x = c % w, y = (c / w) | 0;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && !comp[c - 1] && m[c - 1] > th) { comp[c - 1] = id; q[tl++] = c - 1; }
      if (x < w - 1 && !comp[c + 1] && m[c + 1] > th) { comp[c + 1] = id; q[tl++] = c + 1; }
      if (y > 0 && !comp[c - w] && m[c - w] > th) { comp[c - w] = id; q[tl++] = c - w; }
      if (y < h - 1 && !comp[c + w] && m[c + w] > th) { comp[c + w] = id; q[tl++] = c + w; }
    }
    sizes.push(size); bbox.push([x0, y0, x1, y1]);
  }
  return { comp, sizes, bbox, count: id };
}

/** Label map ko r pixel bahar tak phailao (nearest label). */
export function dilateLabels(k: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let v = k[y * w + x];
    for (let d = 1; !v && d <= r; d++) { if (x - d >= 0) v = k[y * w + x - d]; if (!v && x + d < w) v = k[y * w + x + d]; }
    t[y * w + x] = v;
  }
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    let v = t[y * w + x];
    for (let d = 1; !v && d <= r; d++) { if (y - d >= 0) v = t[(y - d) * w + x]; if (!v && y + d < h) v = t[(y + d) * w + x]; }
    o[y * w + x] = v;
  }
  return o;
}

/** Binary erosion (square window), prefix-sum se. */
export function erode(bin: Uint8Array, w: number, h: number, r: number): Uint8Array {
  if (r <= 0) return bin;
  const t = new Uint8Array(w * h), o = new Uint8Array(w * h);
  const pw = new Int32Array(w + 1), ph = new Int32Array(h + 1);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) pw[x + 1] = pw[x] + bin[y * w + x];
    for (let x = 0; x < w; x++) { const a = Math.max(0, x - r), b = Math.min(w, x + r + 1); t[y * w + x] = (pw[b] - pw[a]) === (b - a) ? 1 : 0; }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) ph[y + 1] = ph[y] + t[y * w + x];
    for (let y = 0; y < h; y++) { const a = Math.max(0, y - r), b = Math.min(h, y + r + 1); o[y * w + x] = (ph[b] - ph[a]) === (b - a) ? 1 : 0; }
  }
  return o;
}

/**
 * Erode -> har core ek seed -> seeds ko mask ke andar phailao (BFS).
 * Chipke hue objects alag ho jaate hain.
 */
export function splitObjects(bin: Uint8Array, w: number, h: number, r: number): Labels {
  const n = w * h, er = erode(bin, w, h, r), L = labelObjects(er, w, h, 0.5);
  const lab = new Int32Array(n), q = new Int32Array(n);
  let hd = 0, tl = 0;
  for (let i = 0; i < n; i++) if (er[i]) { lab[i] = L.comp[i]; q[tl++] = i; }
  while (hd < tl) {
    const c = q[hd++], x = c % w, y = (c / w) | 0, l = lab[c];
    if (x > 0 && bin[c - 1] && !lab[c - 1]) { lab[c - 1] = l; q[tl++] = c - 1; }
    if (x < w - 1 && bin[c + 1] && !lab[c + 1]) { lab[c + 1] = l; q[tl++] = c + 1; }
    if (y > 0 && bin[c - w] && !lab[c - w]) { lab[c - w] = l; q[tl++] = c - w; }
    if (y < h - 1 && bin[c + w] && !lab[c + w]) { lab[c + w] = l; q[tl++] = c + w; }
  }
  const sizes: number[] = new Array<number>(L.count + 1).fill(0);
  const bbox: (BBox | null)[] = [null];
  for (let i = 1; i <= L.count; i++) bbox.push([w, h, 0, 0]);
  for (let i = 0; i < n; i++) {
    const l = lab[i]; if (!l) continue;
    sizes[l]++;
    const x = i % w, y = (i / w) | 0, b = bbox[l] as BBox;
    if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
  }
  return { comp: lab, sizes, bbox, count: L.count };
}
