/**
 * Verifies the engine end to end in Node (real U2-Net model, real pipeline).
 *   npm test        (uses tsx, ~10 s)
 *
 * 1. package metadata: version constant matches package.json, CDN URLs are well formed
 * 2. background input helpers (colour, gradient, blur, transparent)
 * 3. segmentation: subject kept, background removed, corners transparent
 * 4. export: transparent PNG, PNG on a colour, JPEG output
 * 5. editing: erase / restore brush, object toggle, rectangle erase
 */
import { createCanvas, loadImage, ImageData } from '@napi-rs/canvas';
import * as ortNode from 'onnxruntime-node';
import { readFileSync } from 'node:fs';
// Tests the BUILT package (what gets published), so run `npm run build:lib` first (npm test does).
import { createBgRemover, defaultAssets, resolveBackground, setCanvasFactory, VERSION } from '../dist/bg-remover/fesm2022/serotask-ngx-bg-remover-core.mjs';

declare const process: { exit(code: number): never };
let failures = 0;
const check = (ok: boolean, message: string) => {
  if (!ok) { failures++; console.error('FAIL: ' + message); } else console.log('ok:   ' + message);
};

// ---- 1. metadata
const pkg = JSON.parse(readFileSync(new URL('../projects/bg-remover/package.json', import.meta.url), 'utf8'));
check(VERSION === pkg.version, `VERSION constant (${VERSION}) matches package.json (${pkg.version})`);
const a = defaultAssets();
check(a.modelUrl.includes(`${pkg.name}@${pkg.version}/models/u2netp.onnx`), 'default model URL points at this package version');
check(a.ortUrl.endsWith('ort.min.js') && a.wasmPaths.endsWith('/dist/'), 'default onnxruntime URLs');

// ---- 2. background helpers
check((await resolveBackground('transparent')).kind === 'none', "'transparent' resolves to none");
check((await resolveBackground('#2563eb')).color === '#2563eb', 'css colour resolves to a colour background');
check((await resolveBackground({ gradient: ['#fff', '#000'] })).kind === 'grad', 'gradient resolves');
check((await resolveBackground({ blur: true })).kind === 'blur', 'blur resolves');

// ---- 3. segmentation
(globalThis as unknown as { ImageData: unknown }).ImageData = ImageData;
setCanvasFactory((w, h) => createCanvas(w, h) as never);
const remover = createBgRemover({
  ort: ortNode as never,
  model: new Uint8Array(readFileSync(new URL('../projects/bg-remover/models/u2netp.onnx', import.meta.url))),
});
const img = await loadImage(new URL('./astronaut.png', import.meta.url).pathname);
const src = createCanvas(img.width, img.height);
src.getContext('2d').drawImage(img, 0, 0);

const s = await remover.process(src as never);
check(s.segmented && s.objects.length >= 1, `segmented, ${s.objects.length} object(s) found`);
const cut = s.render() as ImageData;
let opaque = 0, clear = 0;
for (let i = 3; i < cut.data.length; i += 4) { if (cut.data[i] > 200) opaque++; else if (cut.data[i] < 20) clear++; }
const total = cut.width * cut.height;
check(opaque / total > 0.1 && opaque / total < 0.8, `subject kept (${(100 * opaque / total).toFixed(0)}% opaque)`);
check(clear / total > 0.2, `background removed (${(100 * clear / total).toFixed(0)}% transparent)`);
const alphaAt = (x: number, y: number) => cut.data[(y * cut.width + x) * 4 + 3];
check(alphaAt(5, 5) < 20 && alphaAt(cut.width - 5, 5) < 20, 'top corners are transparent');

// ---- 4. export
const png = await s.export();
const onBlue = await s.export({ background: '#2563eb' });
const jpg = await s.export({ type: 'image/jpeg', quality: 0.9 });
check(png.size > 1000 && png.type.includes('png'), `transparent PNG exported (${(png.size / 1024).toFixed(0)} KB)`);
check(onBlue.size > 1000, 'PNG on a colour exported');
check(jpg.type.includes('jpeg'), 'JPEG exported (flattened on white)');
const decoded = await loadImage(Buffer.from(await onBlue.arrayBuffer()));
const probe = createCanvas(decoded.width, decoded.height); const pc = probe.getContext('2d'); pc.drawImage(decoded, 0, 0);
const px = pc.getImageData(5, 5, 1, 1).data;
check(px[2] > 200 && px[0] < 80, 'corner pixel is the chosen blue');

// ---- 5. editing
s.eraseRect({ x: 0, y: 0, w: s.width, h: s.height });
check((s.render() as ImageData).data[3] === 0, 'eraseRect clears pixels');
s.resetEdits();
const objs = s.objects.length;
s.setObjectEnabled(0, false);
const off = s.render() as ImageData; let kept = 0;
for (let i = 3; i < off.data.length; i += 4) if (off.data[i] > 200) kept++;
check(objs >= 1 && kept < opaque, 'switching the object off removes it from the result');
s.setObjectEnabled(0, true);
s.brush(256, 256, 30, 'erase');
check((s.render() as ImageData).data[(256 * s.width + 256) * 4 + 3] === 0, 'erase brush clears pixels');
s.brush(256, 256, 30, 'restore');
check((s.render() as ImageData).data[(256 * s.width + 256) * 4 + 3] === 255, 'restore brush brings pixels back');

console.log(failures ? `\n${failures} check(s) FAILED` : '\nAll checks passed.');
process.exit(failures ? 1 : 0);
