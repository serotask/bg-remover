export interface Rect { x: number; y: number; w: number; h: number; }
export type BBox = [number, number, number, number];

/** Ek alag object (connected region) jo mask se mila. */
export interface ObjectInfo { size: number; bb: BBox; thumb: string; }

export type BgKind = 'none' | 'color' | 'grad' | 'scene' | 'blur' | 'upload';
export interface Background {
  id: string;
  name: string;
  kind: BgKind;
  color?: string;
  g?: [string, string];
  url?: string;
  img?: HTMLImageElement;
  cat?: string;
}

export type PresetName = 'photo' | 'poster';

export interface RenderParams {
  sharp: number;
  refine: boolean;
  filterObjects: boolean;
  contentMode: boolean;
  clean: number;
  trim: number;
  tol: number;
}

export interface Labels {
  comp: Int32Array;
  sizes: number[];
  bbox: (BBox | null)[];
  count: number;
}
