import { BgEngine } from './engine';
import { NONE, paintBackground } from './backgrounds';
import { createCanvas, ctx2d } from './env';
import { type ImageInput, loadImage, toSourceCanvas } from './input';
export type { ImageInput };
import { LoadProgress, OrtLike, SELF_HOST_HINT, absoluteUrl, defaultAssets, dirOf, fetchBytes, loadOrtScript } from './ort';
import { Segmenter } from './segmentation';
import type { Background, PresetName, Rect, RenderParams } from './types';

/* ------------------------------------------------------------------ options */

export interface BgRemoverOptions {
  /** URL of u2netp.onnx. Default: this package's copy on jsDelivr. Use `npx serotask-bg-remover copy-assets` to self-host. */
  modelUrl?: string;
  /** URL of onnxruntime-web `ort.min.js`. Default: jsDelivr. */
  ortUrl?: string;
  /** Folder that holds `ort-wasm-simd.wasm`. Default: same folder as `ortUrl`. */
  wasmPaths?: string;
  /** Bring your own onnxruntime (onnxruntime-web or onnxruntime-node). Skips loading `ortUrl`. */
  ort?: OrtLike;
  /** Provide model bytes yourself. Skips downloading `modelUrl`. */
  model?: Uint8Array;
  /** Passed to onnxruntime. Default `['wasm']` for the browser runtime. */
  executionProviders?: string[];
  /** Download progress for runtime + model. */
  onProgress?: (p: LoadProgress) => void;
}

export interface SessionSettings {
  /** `photo` = subject cutout (people, products). `poster` = keep all content on flat graphics. */
  preset: PresetName;
  /** Longest side in px; larger images are downscaled. Default 1600. */
  maxSize: number;
  /** Edge sharpness 0-40. Default 10. */
  sharp: number;
  /** Edge refinement (guided filter). Default true. */
  refine: boolean;
  /** Keep only selected objects (default: the main subject). Default true. */
  filterObjects: boolean;
  /** Edge colour cleanup 0-10. */
  clean: number;
  /** Edge trim in px 0-20. */
  trim: number;
  /** Trim tolerance 10-160. Default 90. */
  tol: number;
  /** Object split 0-40, separates touching objects. */
  split: number;
  /** Content sensitivity 3-40 (poster mode). Default 10. */
  sensitivity: number;
  /** Poster mode switch. Set by `preset`, can be overridden. */
  contentMode: boolean;
}

export type SessionOptions = Partial<SessionSettings>;

const PRESETS: Record<PresetName, Pick<SessionSettings, 'contentMode' | 'split' | 'trim' | 'clean'>> = {
  photo: { contentMode: false, split: 0, trim: 2, clean: 5 },
  poster: { contentMode: true, split: 28, trim: 14, clean: 0 },
};

export function resolveSettings(o: SessionOptions = {}): SessionSettings {
  const preset = o.preset ?? 'photo';
  return { preset, maxSize: 1600, sharp: 10, refine: true, filterObjects: true, tol: 90, sensitivity: 10, ...PRESETS[preset], ...o };
}

/* ---------------------------------------------------------------- background */

export type BackgroundInput =
  | string                                  // any CSS colour: '#fff', 'white', 'rgb(...)'; 'transparent' = none
  | Background                              // ready-made (COLOR_BACKGROUNDS, your own scenes ...)
  | { gradient: [string, string] }
  | { image: string | HTMLImageElement | ImageBitmap | HTMLCanvasElement }
  | { blur: true };

export async function resolveBackground(b: BackgroundInput | undefined | null): Promise<Background> {
  if (!b) return NONE;
  if (typeof b === 'string') return b === 'transparent' ? NONE : { id: 'c', name: b, kind: 'color', color: b };
  if ('kind' in b) return b;
  if ('gradient' in b) return { id: 'g', name: 'gradient', kind: 'grad', g: b.gradient };
  if ('blur' in b) return { id: 'blur', name: 'Blurred original', kind: 'blur' };
  const img = typeof b.image === 'string' ? await loadImage(b.image) : b.image;
  return { id: 'img', name: 'image', kind: 'upload', img: img as HTMLImageElement };
}

export interface ExportOptions {
  background?: BackgroundInput;
  /** 'image/png' (default, keeps transparency), 'image/jpeg' or 'image/webp'. */
  type?: string;
  quality?: number;
  /** One-off render overrides (sharp, trim ...). */
  params?: Partial<RenderParams>;
}

/* ------------------------------------------------------------------- session */

/** One image being edited. Create it with `remover.open(image)`. */
export class BgSession {
  readonly engine = new BgEngine();
  /** The (possibly downscaled) source pixels. */
  readonly source: HTMLCanvasElement;
  settings: SessionSettings;

  constructor(private readonly seg: Segmenter, source: HTMLCanvasElement, settings: SessionSettings) {
    this.source = source; this.settings = settings;
    this.engine.setSource(ctx2d(source, true).getImageData(0, 0, source.width, source.height));
  }

  get width(): number { return this.engine.w; }
  get height(): number { return this.engine.h; }
  /** True once `segment()` has run. */
  get segmented(): boolean { return !!this.engine.raw; }

  /** Run the AI model (on the whole image, or only inside `rect`) and rebuild the mask. */
  async segment(rect: Rect | null = null): Promise<void> {
    const { w, h } = this.engine, s = this.settings;
    const raw = await this.seg.segment(this.source, rect, w, h);
    this.engine.setMask(raw, rect, s.contentMode, s.split, s.sensitivity);
  }

  private params(o?: Partial<RenderParams>): RenderParams {
    const s = this.settings;
    return { sharp: s.sharp, refine: s.refine, filterObjects: s.filterObjects, contentMode: s.contentMode, clean: s.clean, trim: s.trim, tol: s.tol, ...o };
  }

  /** Current RGBA cutout. */
  render(overrides?: Partial<RenderParams>): ImageData | null {
    return this.engine.compose(this.params(overrides));
  }

  /** Cutout as a canvas (transparent background). */
  toCanvas(overrides?: Partial<RenderParams>): HTMLCanvasElement {
    const out = this.render(overrides);
    if (!out) throw new Error('Call segment() before rendering.');
    const c = createCanvas(out.width, out.height);
    ctx2d(c).putImageData(out, 0, 0);
    return c;
  }

  /** Cutout (optionally on a background) as an image file. */
  async export(o: ExportOptions = {}): Promise<Blob> {
    const cut = this.toCanvas(o.params);
    const bg = await resolveBackground(o.background);
    let cv = cut;
    const type = o.type ?? 'image/png';
    const needsBg = bg.kind !== 'none' || type === 'image/jpeg';
    if (needsBg) {
      cv = createCanvas(cut.width, cut.height);
      const x = ctx2d(cv);
      if (bg.kind === 'none') { x.fillStyle = '#ffffff'; x.fillRect(0, 0, cv.width, cv.height); }
      else paintBackground(x, cv.width, cv.height, bg, this.source);
      x.drawImage(cut, 0, 0);
    }
    return canvasToBlob(cv, type, o.quality);
  }

  /** Objects found in the image (0-based). `on` says if the object is kept in the result. */
  get objects(): { size: number; bbox: [number, number, number, number]; on: boolean }[] {
    return this.engine.info.map((o, i) => ({ size: o.size, bbox: o.bb, on: !!this.engine.on[i + 1] }));
  }
  setObjectEnabled(index: number, on: boolean): void { if (this.engine.on[index + 1] !== undefined) this.engine.on[index + 1] = on ? 1 : 0; }

  /** Hand-retouch: paint a circle that is erased (`erase`) or brought back (`restore`). Coordinates are in source pixels. */
  brush(x: number, y: number, radius: number, mode: 'erase' | 'restore'): void {
    const man = this.engine.manual; if (!man) return;
    const { w, h } = this.engine, v = mode === 'erase' ? -1 : 1;
    for (let yy = Math.max(0, Math.floor(y - radius)); yy <= Math.min(h - 1, Math.ceil(y + radius)); yy++)
      for (let xx = Math.max(0, Math.floor(x - radius)); xx <= Math.min(w - 1, Math.ceil(x + radius)); xx++)
        if ((xx - x) ** 2 + (yy - y) ** 2 <= radius * radius) man[yy * w + xx] = v;
  }
  eraseRect(r: Rect): void {
    const man = this.engine.manual; if (!man) return;
    const { w, h } = this.engine;
    for (let y = Math.max(0, r.y); y < Math.min(h, r.y + r.h); y++) for (let x = Math.max(0, r.x); x < Math.min(w, r.x + r.w); x++) man[y * w + x] = -1;
  }
  resetEdits(): void { this.engine.manual?.fill(0); }
}

export function canvasToBlob(c: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  const anyC = c as HTMLCanvasElement & { convertToBlob?: (o: unknown) => Promise<Blob> };
  return new Promise((resolve, reject) => {
    if (typeof c.toBlob === 'function') c.toBlob(b => (b ? resolve(b) : reject(new Error('Could not encode image'))), type, quality);
    else if (anyC.convertToBlob) anyC.convertToBlob({ type, quality }).then(resolve, reject);
    else reject(new Error('Canvas cannot be encoded in this environment'));
  });
}

/* ------------------------------------------------------------------- remover */

export type RemoveOptions = SessionOptions & ExportOptions;

export class BgRemover {
  private seg: Segmenter | null = null;
  private pending: Promise<void> | null = null;

  constructor(private readonly options: BgRemoverOptions = {}) {}

  get ready(): boolean { return !!this.seg; }

  /** Download runtime + model and start the inference session. Safe to call many times. */
  init(): Promise<void> {
    if (this.seg) return Promise.resolve();
    if (!this.pending) this.pending = this.load().catch(e => { this.pending = null; throw e; });
    return this.pending;
  }

  private async load(): Promise<void> {
    const o = this.options, d = defaultAssets();
    let ortUrl = absoluteUrl(o.ortUrl ?? d.ortUrl);
    let ort = o.ort;
    let selfHosted = !!o.ortUrl;
    if (!ort) {
      try { ort = await loadOrtScript(ortUrl); }
      catch (e) {
        if (!o.ortUrl) throw e;
        // Your self-hosted copy is missing: fall back to the CDN so the app still works.
        console.warn('[serotask-bg-remover] ' + (e as Error).message + ' Falling back to the CDN.');
        ortUrl = d.ortUrl; selfHosted = false;
        ort = await loadOrtScript(ortUrl);
      }
    }
    const wasm = ort.env?.wasm;
    if (wasm) {
      wasm.numThreads = 1;   // single thread: no SharedArrayBuffer / COOP+COEP headers needed
      wasm.proxy = false;
      if (!o.ort) wasm.wasmPaths = selfHosted && o.wasmPaths ? absoluteUrl(o.wasmPaths) : selfHosted ? dirOf(ortUrl) : d.wasmPaths;
    }
    let bytes = o.model;
    if (!bytes) {
      try { bytes = await fetchBytes(absoluteUrl(o.modelUrl ?? d.modelUrl), o.onProgress); }
      catch (e) {
        if (!o.modelUrl) throw e;
        console.warn('[serotask-bg-remover] ' + (e as Error).message + ' Falling back to the CDN.');
        bytes = await fetchBytes(d.modelUrl, o.onProgress);
      }
    }
    const eps = o.executionProviders ?? (o.ort ? undefined : ['wasm']);
    try {
      const session = await ort.InferenceSession.create(bytes, eps ? { executionProviders: eps } : undefined);
      this.seg = new Segmenter(ort, session);
    } catch (e) {
      throw new Error('Could not start onnxruntime (' + (e as Error).message + '). If this mentions a .wasm file, the runtime folder is missing or served with the wrong type. ' + SELF_HOST_HINT);
    }
  }

  /** Decode an image and prepare a session. Does not run the model yet: call `session.segment()`. */
  async open(input: ImageInput, options: SessionOptions = {}): Promise<BgSession> {
    await this.init();
    const s = resolveSettings(options);
    return new BgSession(this.seg as Segmenter, await toSourceCanvas(input, s.maxSize), s);
  }

  /** open() + segment(): ready-to-use session with the model already run. */
  async process(input: ImageInput, options: SessionOptions = {}): Promise<BgSession> {
    const s = await this.open(input, options);
    await s.segment();
    return s;
  }

  /** One-liner: image in, background-free image (Blob) out. */
  async remove(input: ImageInput, options: RemoveOptions = {}): Promise<Blob> {
    const s = await this.process(input, options);
    return s.export(options);
  }
}

export function createBgRemover(options: BgRemoverOptions = {}): BgRemover { return new BgRemover(options); }

let shared: BgRemover | null = null;
/** Shortcut using a shared BgRemover. Pass `runtime` on the first call to customise asset URLs. */
export function removeBackground(input: ImageInput, options: RemoveOptions & { runtime?: BgRemoverOptions } = {}): Promise<Blob> {
  shared ??= new BgRemover(options.runtime);
  return shared.remove(input, options);
}
