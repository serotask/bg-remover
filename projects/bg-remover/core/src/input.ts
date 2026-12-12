import { createCanvas, ctx2d } from './env';

/** Anything we can turn into pixels. */
export type ImageInput =
  | string                // URL / data: URL / blob: URL
  | Blob                  // File is a Blob
  | HTMLImageElement
  | HTMLCanvasElement
  | ImageBitmap
  | ImageData;

const isCanvas = (v: unknown): v is HTMLCanvasElement => !!v && typeof (v as HTMLCanvasElement).getContext === 'function';
const isImageData = (v: unknown): v is ImageData => !!v && typeof v === 'object' && 'data' in (v as object) && 'width' in (v as object) && !isCanvas(v);
const isBlob = (v: unknown): v is Blob => typeof Blob !== 'undefined' && v instanceof Blob;

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const im = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => reject(new Error('Could not load image: ' + src.slice(0, 80)));
    im.src = src;
  });
}

async function decode(input: ImageInput): Promise<{ src: CanvasImageSource; w: number; h: number; done?: () => void }> {
  if (typeof input === 'string') {
    const im = await loadImage(input);
    return { src: im, w: im.naturalWidth, h: im.naturalHeight };
  }
  if (isBlob(input)) {
    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(input);
      return { src: bmp, w: bmp.width, h: bmp.height, done: () => bmp.close?.() };
    }
    const url = URL.createObjectURL(input);
    try { const im = await loadImage(url); return { src: im, w: im.naturalWidth, h: im.naturalHeight }; }
    finally { URL.revokeObjectURL(url); }
  }
  if (isImageData(input)) {
    const c = createCanvas(input.width, input.height);
    ctx2d(c).putImageData(input, 0, 0);
    return { src: c, w: c.width, h: c.height };
  }
  const el = input as HTMLImageElement & HTMLCanvasElement & ImageBitmap;
  const w = el.naturalWidth || el.width, h = el.naturalHeight || el.height;
  if (!w || !h) throw new Error('Image has no size yet. Wait for it to finish loading.');
  return { src: el, w, h };
}

/** Decode any input into a canvas, downscaled so the longest side is at most `maxSize`. */
export async function toSourceCanvas(input: ImageInput, maxSize: number): Promise<HTMLCanvasElement> {
  const d = await decode(input);
  const sc = Math.min(1, maxSize / Math.max(d.w, d.h));
  const w = Math.max(1, Math.round(d.w * sc)), h = Math.max(1, Math.round(d.h * sc));
  const c = createCanvas(w, h);
  ctx2d(c, true).drawImage(d.src, 0, 0, w, h);
  d.done?.();
  return c;
}
