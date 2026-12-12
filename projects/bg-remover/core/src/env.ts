/**
 * Tiny environment layer. Everything that touches the DOM goes through here,
 * so the package is SSR-safe (nothing runs at import time) and testable in Node.
 */
export type CanvasLike = HTMLCanvasElement;

type CanvasFactory = (w: number, h: number) => CanvasLike;

let factory: CanvasFactory | null = null;

/** Override how canvases are created (e.g. @napi-rs/canvas in Node). */
export function setCanvasFactory(f: CanvasFactory | null): void { factory = f; }

export function createCanvas(w: number, h: number): CanvasLike {
  if (factory) return factory(w, h);
  if (typeof document === 'undefined') {
    throw new Error('serotask-bg-remover needs a browser (document is undefined). Call it from client-side code only, e.g. inside an event handler or useEffect.');
  }
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function ctx2d(c: CanvasLike, willReadFrequently = false): CanvasRenderingContext2D {
  const x = c.getContext('2d', willReadFrequently ? { willReadFrequently: true } : undefined) as CanvasRenderingContext2D | null;
  if (!x) throw new Error('Could not get a 2D canvas context');
  return x;
}
