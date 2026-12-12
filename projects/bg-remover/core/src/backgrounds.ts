import { createCanvas } from './env';
import { Background } from './types';

export const NONE: Background = { id: 'none', name: 'Transparent', kind: 'none' };
export const BLUR: Background = { id: 'blur', name: 'Blurred original', kind: 'blur' };
export const UPLOAD: Background = { id: 'upload', name: 'Upload your own background', kind: 'upload' };

const SOLIDS: [string, string][] = [['White', '#ffffff'], ['Ivory', '#fff9ec'], ['Cream', '#f5e9d3'], ['Light grey', '#e5e7eb'], ['Grey', '#9ca3af'], ['Slate', '#475569'], ['Charcoal', '#1f2937'], ['Black', '#0a0a0a'], ['Red', '#dc2626'], ['Crimson', '#9f1239'], ['Orange', '#f97316'], ['Amber', '#f59e0b'], ['Yellow', '#facc15'], ['Lime', '#84cc16'], ['Green', '#16a34a'], ['Emerald', '#059669'], ['Teal', '#0d9488'], ['Cyan', '#06b6d4'], ['Sky blue', '#38bdf8'], ['Blue', '#2563eb'], ['Royal blue', '#1e3a8a'], ['Indigo', '#4f46e5'], ['Violet', '#7c3aed'], ['Purple', '#9333ea'], ['Magenta', '#c026d3'], ['Pink', '#ec4899'], ['Rose', '#f43f5e'], ['Peach', '#fdba74'], ['Mint', '#a7f3d0'], ['Lavender', '#ddd6fe'], ['Baby blue', '#bfdbfe'], ['Blush', '#fbcfe8']];
const GRADS: [string, string, string][] = [['Peach glow', '#ffecd2', '#fcb69f'], ['Soft sky', '#a1c4fd', '#c2e9fb'], ['Fresh mint', '#d4fc79', '#96e6a1'], ['Lilac', '#e0c3fc', '#8ec5fc'], ['Candy', '#ff9a9e', '#fad0c4'], ['Ocean', '#2193b0', '#6dd5ed'], ['Sunset', '#ff7e5f', '#feb47b'], ['Royal night', '#141e30', '#243b55'], ['Aqua', '#00c6ff', '#0072ff'], ['Fire', '#f12711', '#f5af19'], ['Forest', '#134e5e', '#71b280'], ['Berry', '#8e2de2', '#4a00e0'], ['Pink glow', '#f4c4f3', '#fc67fa'], ['Cotton', '#fbc2eb', '#a6c1ee'], ['Dusk', '#2c3e50', '#fd746c'], ['Lemon', '#fff1a8', '#fbd786'], ['Steel', '#bdc3c7', '#2c3e50'], ['Emerald sea', '#43cea2', '#185a9d'], ['Plum', '#c33764', '#1d2671'], ['Coral', '#ff9966', '#ff5e62'], ['Spring', '#f6d365', '#fda085'], ['Ice', '#e0eafc', '#cfdef3'], ['Deep night', '#0f2027', '#2c5364'], ['Magenta', '#f093fb', '#f5576c'], ['Lagoon', '#43e97b', '#38f9d7'], ['Honey', '#f7971e', '#ffd200'], ['Pearl', '#fdfbfb', '#ebedee'], ['Midnight', '#232526', '#414345']];

/** Colors tab: Transparent, Blur, Upload + 32 solid + 28 gradient. */
export const COLOR_BACKGROUNDS: Background[] = [
  NONE, BLUR, UPLOAD,
  ...SOLIDS.map(([name, color], i): Background => ({ id: 's' + i, name, kind: 'color', color })),
  ...GRADS.map(([name, a, b], i): Background => ({ id: 'g' + i, name, kind: 'grad', g: [a, b] })),
];

export const gradCss = (g: [string, string]): string => `linear-gradient(180deg,${g[0]},${g[1]})`;

function coverDraw(x: CanvasRenderingContext2D, img: HTMLImageElement, w: number, h: number): void {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
  x.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
}

/** Background ko canvas par paint karo (export aur blur/upload preview dono ke liye). */
export function paintBackground(x: CanvasRenderingContext2D, w: number, h: number, bg: Background, original: HTMLCanvasElement): void {
  if (bg.kind === 'color' && bg.color) { x.fillStyle = bg.color; x.fillRect(0, 0, w, h); }
  else if (bg.kind === 'grad' && bg.g) {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg.g[0]); g.addColorStop(1, bg.g[1]);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  } else if ((bg.kind === 'scene' || bg.kind === 'upload') && bg.img) coverDraw(x, bg.img, w, h);
  else if (bg.kind === 'blur') { x.filter = 'blur(14px)'; const m = 24; x.drawImage(original, -m, -m, w + 2 * m, h + 2 * m); x.filter = 'none'; }
}

/** CSS `background` jo Result canvas ke peeche preview dikhata hai ('' = transparent checker). */
export function previewCss(bg: Background, original: HTMLCanvasElement, w: number, h: number): string {
  if (bg.kind === 'none' || (bg.kind === 'upload' && !bg.img)) return '';
  if (bg.kind === 'color' && bg.color) return bg.color;
  if (bg.kind === 'grad' && bg.g) return gradCss(bg.g);
  if (bg.kind === 'scene' && bg.url) return `url(${bg.url}) center/cover no-repeat`;
  const c = createCanvas(w || 4, h || 3);
  paintBackground(c.getContext('2d') as CanvasRenderingContext2D, c.width, c.height, bg, original);
  return `url(${c.toDataURL('image/jpeg', 0.85)}) center/cover no-repeat`;
}
