import { BBox } from './types';
import { dilateLabels, splitObjects } from './mask-ops';

export interface ObjectBuild { dl: Uint8Array; on: Uint8Array; info: { size: number; bb: BBox }[]; }

/**
 * Mask se alag objects nikaalo. Default mein wahi object ON jisme sabse zyada skin-tone pixels hon (insaan),
 * warna sabse bada.
 */
export function buildObjects(refined: Float32Array, rgba: Uint8ClampedArray, w: number, h: number, contentMode: boolean, split: number): ObjectBuild {
  const bin = new Uint8Array(w * h), th = contentMode ? 0.7 : 0.35;
  for (let i = 0; i < bin.length; i++) bin[i] = refined[i] > th ? 1 : 0;
  const rr = Math.round(Math.max(w, h) * split / 1000);
  let L = splitObjects(bin, w, h, rr);
  if (!L.count) L = splitObjects(bin, w, h, 0);
  const minSize = w * h * 0.004;
  const ids: number[] = [];
  for (let i = 1; i <= L.count; i++) if (L.sizes[i] >= minSize) ids.push(i);
  ids.sort((a, b) => L.sizes[b] - L.sizes[a]);
  ids.length = Math.min(ids.length, 12);
  const map = new Int32Array(L.count + 1);
  ids.forEach((id, i) => { map[id] = i + 1; });
  const lab = new Uint8Array(w * h);
  for (let i = 0; i < lab.length; i++) lab[i] = map[L.comp[i]];
  const dl = dilateLabels(lab, w, h, Math.max(3, Math.round(Math.max(w, h) / (contentMode ? 150 : 50))));
  const on = new Uint8Array(ids.length + 1);
  const skin = new Int32Array(ids.length + 1);
  for (let i = 0; i < lab.length; i++) {
    const l = lab[i]; if (!l) continue;
    const r = rgba[i * 4], g = rgba[i * 4 + 1], b = rgba[i * 4 + 2];
    if (r > 95 && g > 40 && b > 20 && Math.max(r, g, b) - Math.min(r, g, b) > 15 && Math.abs(r - g) > 15 && r > g && r > b) skin[l]++;
  }
  let best = 1, bs = 0;
  for (let l = 1; l <= ids.length; l++) if (skin[l] > bs) { bs = skin[l]; best = l; }
  if (ids.length) on[bs > 0.02 * L.sizes[ids[best - 1]] ? best : 1] = 1;
  const info = ids.map(id => ({ size: L.sizes[id], bb: L.bbox[id] as BBox }));
  return { dl, on, info };
}
