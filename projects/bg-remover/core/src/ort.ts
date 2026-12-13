import { ORT_VERSION, PACKAGE_NAME, VERSION } from './version';

/** The small slice of the onnxruntime API we use. Works with onnxruntime-web and onnxruntime-node. */
export interface OrtSessionLike {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run(feeds: Record<string, unknown>): Promise<Record<string, { data: ArrayLike<number> }>>;
}
export interface OrtLike {
  env?: { wasm?: { numThreads?: number; proxy?: boolean; wasmPaths?: string | Record<string, string> } };
  InferenceSession: { create(model: Uint8Array, options?: unknown): Promise<OrtSessionLike> };
  Tensor: new (type: 'float32', data: Float32Array, dims: number[]) => unknown;
}

export interface AssetUrls { modelUrl: string; ortUrl: string; wasmPaths: string }

const CDN = 'https://cdn.jsdelivr.net/npm';

export const SELF_HOST_HINT =
  'Self-hosting? Run `npx serotask-bg-remover copy-assets public/serotask` (use your static folder) and make sure that folder is served, ' +
  'or remove the `modelUrl` / `ortUrl` options to use the CDN defaults.';

/** Zero-config defaults: model from this package on jsDelivr, runtime from onnxruntime-web on jsDelivr. */
export function defaultAssets(): AssetUrls {
  return {
    modelUrl: `${CDN}/${PACKAGE_NAME}@${VERSION}/models/u2netp.onnx`,
    ortUrl: `${CDN}/onnxruntime-web@${ORT_VERSION}/dist/ort.min.js`,
    wasmPaths: `${CDN}/onnxruntime-web@${ORT_VERSION}/dist/`,
  };
}

export function absoluteUrl(u: string): string {
  if (typeof document !== 'undefined' && document.baseURI) {
    try { return new URL(u, document.baseURI).href; } catch { /* fall through */ }
  }
  return u;
}

export function dirOf(url: string): string {
  const i = url.lastIndexOf('/');
  return i >= 0 ? url.slice(0, i + 1) : '';
}

const scriptCache = new Map<string, Promise<OrtLike>>();

/**
 * Loads onnxruntime-web as a plain <script> (UMD, global `ort`).
 * Loading it this way keeps the package independent of the bundler:
 * no webpack / Vite / esbuild wasm configuration is needed in Angular, React or Next.js.
 */
export function loadOrtScript(url: string): Promise<OrtLike> {
  const g = globalThis as { ort?: OrtLike };
  if (g.ort) return Promise.resolve(g.ort);
  if (typeof document === 'undefined') {
    return Promise.reject(new Error('onnxruntime-web can only be loaded in a browser. Pass your own runtime with the `ort` option for non-browser use.'));
  }
  let p = scriptCache.get(url);
  if (!p) {
    p = new Promise<OrtLike>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url; s.async = true;
      s.onload = () => (g.ort ? resolve(g.ort) : reject(new Error('Loaded ' + url + ' but it is not onnxruntime-web (the server probably returned an HTML page). ' + SELF_HOST_HINT)));
      s.onerror = () => { scriptCache.delete(url); reject(new Error('Could not load onnxruntime-web from ' + url + '. ' + SELF_HOST_HINT)); };
      document.head.appendChild(s);
    });
    scriptCache.set(url, p);
  }
  return p;
}

export interface LoadProgress { stage: 'runtime' | 'model'; loaded: number; total: number }

export async function fetchBytes(url: string, onProgress?: (p: LoadProgress) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load the AI model (HTTP ${res.status}) from ${url}. ${SELF_HOST_HINT}`);
  if ((res.headers.get('content-type') || '').includes('text/html')) throw new Error(`Expected the AI model at ${url} but the server returned an HTML page. ${SELF_HOST_HINT}`);
  const total = Number(res.headers.get('content-length')) || 0;
  if (!res.body || !onProgress) {
    const b = new Uint8Array(await res.arrayBuffer());
    onProgress?.({ stage: 'model', loaded: b.length, total: b.length });
    return b;
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); loaded += value.length;
    onProgress({ stage: 'model', loaded, total: total || loaded });
  }
  const out = new Uint8Array(loaded);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  return out;
}
