import { buildObjects } from './objects';
import { computeContent } from './content';
import { box, guided } from './mask-ops';
import { completeMask, decontaminate, defringe, fillHoles, unmix } from './refine';
import { BBox, Rect, RenderParams } from './types';

/**
 * Framework-free core: image + AI mask se final cutout (RGBA) banata hai.
 * Angular component sirf UI ka kaam karta hai, saara processing yahin hota hai.
 */
export class BgEngine {
  w = 0;
  h = 0;
  src: ImageData | null = null;
  raw: Float32Array | null = null;
  refined: Float32Array | null = null;
  content: Float32Array | null = null;
  dl: Uint8Array | null = null;
  on: Uint8Array = new Uint8Array(1);
  info: { size: number; bb: BBox }[] = [];
  manual: Float32Array | null = null;
  lastRect: Rect | null = null;

  setSource(img: ImageData): void {
    this.src = img; this.w = img.width; this.h = img.height;
    this.raw = null; this.refined = null; this.content = null; this.dl = null; this.manual = null;
    this.on = new Uint8Array(1); this.info = [];
  }

  /** Model ka raw mask (w*h, 0..1) set karo aur uske baad ke saare steps chalao. */
  setMask(raw: Float32Array, rect: Rect | null, contentMode: boolean, split: number, sensitivity: number): void {
    const src = this.src as ImageData, { w, h } = this;
    this.raw = raw; this.lastRect = rect;
    const gray = new Float32Array(w * h), s = src.data;
    for (let i = 0; i < gray.length; i++) gray[i] = (0.299 * s[i * 4] + 0.587 * s[i * 4 + 1] + 0.114 * s[i * 4 + 2]) / 255;
    const refined = guided(raw, gray, w, h, Math.max(4, Math.round(Math.max(w, h) / 200)), 1e-3);
    const r = rect ?? { x: 0, y: 0, w, h };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (x < r.x || x >= r.x + r.w || y < r.y || y >= r.y + r.h) refined[y * w + x] = 0;
    }
    if (!contentMode) completeMask(refined, s, w, h);
    this.refined = refined;
    this.rebuildObjects(contentMode, split);
    this.recomputeContent(sensitivity);
    this.manual = new Float32Array(w * h);
  }

  rebuildObjects(contentMode: boolean, split: number): void {
    if (!this.refined || !this.src) return;
    const o = buildObjects(this.refined, this.src.data, this.w, this.h, contentMode, split);
    this.dl = o.dl; this.on = o.on; this.info = o.info;
  }

  recomputeContent(sensitivity: number): void {
    if (!this.src) return;
    this.content = computeContent(this.src.data, this.w, this.h, sensitivity, this.lastRect);
  }

  objectAt(x: number, y: number): number {
    if (!this.dl) return 0;
    return this.dl[Math.min(this.h - 1, Math.floor(y)) * this.w + Math.min(this.w - 1, Math.floor(x))];
  }

  /** Final RGBA cutout. */
  compose(p: RenderParams): ImageData | null {
    if (!this.raw || !this.refined || !this.src || !this.manual || !this.dl) return null;
    const { w, h } = this, gain = 1 + p.sharp / 10, m = p.refine ? this.refined : this.raw;
    const out = new ImageData(new Uint8ClampedArray(this.src.data), w, h), o = out.data;
    const af = new Float32Array(m.length);
    for (let i = 0; i < m.length; i++) {
      let a = Math.min(1, Math.max(0, (m[i] - 0.5) * gain + 0.5));
      if (p.filterObjects && !this.on[this.dl[i]]) a = 0;
      if (p.contentMode && this.content && this.content[i] > a) a = this.content[i];
      af[i] = a;
    }
    if (!p.contentMode) fillHoles(af, w, h, Math.max(600, w * h * 0.004));
    if (p.clean > 0 && !p.contentMode) unmix(af, this.src.data, w, h, p.clean);
    if (p.trim > 0) defringe(af, this.src.data, w, h, p.trim, p.tol);
    if (!p.contentMode) {
      const bl = box(af, w, h, 1);
      for (let i = 0; i < af.length; i++) if (bl[i] > 0.02 && bl[i] < 0.98) af[i] = bl[i];
    }
    for (let i = 0; i < af.length; i++) { if (this.manual[i] > 0) af[i] = 1; else if (this.manual[i] < 0) af[i] = 0; }
    decontaminate(af, o, w, h);
    for (let i = 0; i < af.length; i++) o[i * 4 + 3] = Math.round(af[i] * 255);
    return out;
  }
}
