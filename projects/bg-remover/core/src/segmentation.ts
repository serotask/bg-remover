import { createCanvas, ctx2d } from './env';
import type { OrtLike, OrtSessionLike } from './ort';
import type { Rect } from './types';

const S = 320;
const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** U2-Net (small) segmentation. Returns a full-size (w*h) mask in 0..1. */
export class Segmenter {
  constructor(private readonly ort: OrtLike, private readonly session: OrtSessionLike) {}

  async segment(src: HTMLCanvasElement, rect: Rect | null, w: number, h: number): Promise<Float32Array> {
    const r = rect ?? { x: 0, y: 0, w, h };
    const c = createCanvas(S, S);
    const cx = ctx2d(c, true);
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, S, S);
    const d = cx.getImageData(0, 0, S, S).data, plane = S * S;
    let max = 1;
    for (let i = 0; i < d.length; i += 4) max = Math.max(max, d[i], d[i + 1], d[i + 2]);
    const x = new Float32Array(3 * plane);
    for (let i = 0; i < plane; i++) for (let k = 0; k < 3; k++) x[k * plane + i] = (d[i * 4 + k] / max - MEAN[k]) / STD[k];

    const feeds = { [this.session.inputNames[0]]: new this.ort.Tensor('float32', x, [1, 3, S, S]) };
    const out = await this.session.run(feeds);
    const m = out[this.session.outputNames[0]].data;
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < m.length; i++) { const v = m[i]; if (v < mn) mn = v; if (v > mx) mx = v; }

    const mc = createCanvas(S, S);
    const mctx = ctx2d(mc), mi = mctx.createImageData(S, S);
    for (let i = 0; i < plane; i++) {
      const g = ((m[i] - mn) / (mx - mn || 1)) * 255;
      mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = g; mi.data[i * 4 + 3] = 255;
    }
    mctx.putImageData(mi, 0, 0);
    const fc = createCanvas(r.w, r.h);
    const fx = ctx2d(fc, true);
    fx.imageSmoothingQuality = 'high'; fx.drawImage(mc, 0, 0, r.w, r.h);
    const fd = fx.getImageData(0, 0, r.w, r.h).data;
    const raw = new Float32Array(w * h);
    for (let yy = 0; yy < r.h; yy++) for (let xx = 0; xx < r.w; xx++) raw[(r.y + yy) * w + r.x + xx] = fd[(yy * r.w + xx) * 4] / 255;
    return raw;
  }
}
