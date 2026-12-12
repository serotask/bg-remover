/*
 * @serotask/ngx-bg-remover/core: framework-free engine (no UI).
 * Works in any browser app: Angular, React, Next.js, Vue, Svelte, plain JS.
 */
export * from './bg-remover';
export { BgEngine } from './engine';
export { NONE, BLUR, UPLOAD, COLOR_BACKGROUNDS, gradCss, paintBackground, previewCss } from './backgrounds';
export { setCanvasFactory } from './env';
export { VERSION } from './version';
export type { ImageInput } from './input';
export { defaultAssets } from './ort';
export type { AssetUrls, LoadProgress, OrtLike } from './ort';
export type { Background, BgKind, ObjectInfo, PresetName, Rect, RenderParams } from './types';
