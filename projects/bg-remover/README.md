<p align="center"><img src="https://raw.githubusercontent.com/serotask/bg-remover/main/projects/bg-remover/logo.png" width="96" alt="Serotask"></p>

<h1 align="center">Serotask BG Remover</h1>

<p align="center">
  AI background removal that runs <b>100% in the browser</b>.<br>
  No server, no API key, images never leave the device.<br>
  Works with <b>Angular</b>, <b>React</b>, <b>Next.js</b> and plain JavaScript.
</p>

<p align="center">
  <a href="https://serotask.github.io/bg-remover/"><b>Developer demo</b></a> ·
  <a href="https://serotask.com/image/photo-editor"><b>Full editor</b></a> ·
  <a href="https://www.npmjs.com/package/@serotask/ngx-bg-remover">npm</a> ·
  <a href="https://github.com/serotask/bg-remover">GitHub</a>
</p>

## Package or full editor?

- **This package is headless**: no UI, no design. It is the engine, you build the interface that fits your product.
- **Want a ready-made editor?** Use the full Serotask photo editor at **[serotask.com/image/photo-editor](https://serotask.com/image/photo-editor)**.

Typical uses:

1. **Clean images before saving.** Remove the background in the user's browser, then upload only the result to your API / database / S3.
2. **Inside your own editor.** Take the cutout as a canvas layer (Fabric.js, Konva, Pixi, custom) and let users place it on any design.
3. **Automation and previews.** Product catalogues, ID photos, profile pictures, sticker makers.

## Install

```bash
npm install @serotask/ngx-bg-remover
```

Zero config: the AI model (4.4 MB) and onnxruntime-web are fetched from jsDelivr on first use and cached by the browser. To self-host them instead, see [Self-hosting](#self-hosting-offline-no-cdn).

| Import                           | Use for                                                                 |
| -------------------------------- | ----------------------------------------------------------------------- |
| `@serotask/ngx-bg-remover`       | Angular (`BG_REMOVER`, `provideBgRemover`) plus everything from `/core` |
| `@serotask/ngx-bg-remover/react` | React and Next.js (`useBackgroundRemover`)                              |
| `@serotask/ngx-bg-remover/core`  | Framework-free engine (Vue, Svelte, plain JS)                           |

## One-liner (any framework)

```ts
import { removeBackground } from "@serotask/ngx-bg-remover/core";

const blob = await removeBackground(file); // transparent PNG
const onBlue = await removeBackground(file, { background: "#2563eb" });
img.src = URL.createObjectURL(blob);
```

## Before saving to a database

```ts
const cutout = await removeBackground(file); // Blob, transparent PNG
const body = new FormData();
body.append("image", cutout, "product.png");
await fetch("/api/products", { method: "POST", body }); // only the clean image is stored
```

## Angular

```ts
import { Component, inject } from "@angular/core";
import { BG_REMOVER } from "@serotask/ngx-bg-remover";

@Component({
  selector: "app-root",
  standalone: true,
  template: `<input type="file" accept="image/*" (change)="onFile($event)" />
    <img [src]="url" />`,
})
export class AppComponent {
  private readonly remover = inject(BG_REMOVER);
  url = "";

  async onFile(e: Event) {
    const file = (e.target as HTMLInputElement).files![0];
    const blob = await this.remover.remove(file);
    this.url = URL.createObjectURL(blob);
  }
}
```

Optional configuration: `provideBgRemover({ modelUrl, ortUrl })` in `ApplicationConfig.providers`.

## React

```tsx
import { useBackgroundRemover } from "@serotask/ngx-bg-remover/react";

export default function Uploader() {
  const { status, progress, resultUrl, error, remove } = useBackgroundRemover();
  return (
    <>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => e.target.files?.[0] && remove(e.target.files[0])}
      />
      <p>
        {status} {status === "loading" && Math.round(progress * 100) + "%"}
      </p>
      {resultUrl && <img src={resultUrl} alt="Result" />}
    </>
  );
}
```

## Next.js (App Router and Pages Router)

The `react` entry ships with `"use client"` and nothing touches `window` at import time, so SSR and static export just work. No webpack or wasm config is needed. Use the same code as React in a client component.

## Inside an editor (Fabric.js / Konva / canvas)

```ts
const session = await remover.process(file);
const layer = session.toCanvas(); // transparent canvas

canvas.add(new fabric.Image(layer)); // Fabric.js
new Konva.Image({ image: layer }); // Konva
ctx.drawImage(layer, x, y, w, h); // plain canvas
```

## Advanced: sessions (retouch, object picking, tuning)

```ts
import { createBgRemover } from "@serotask/ngx-bg-remover/core";

const remover = createBgRemover({
  onProgress: (p) => console.log(p.stage, p.loaded / p.total),
});
const session = await remover.process(file, { preset: "photo" }); // or 'poster' for flat graphics

session.objects; // objects found, each can be switched on/off
session.setObjectEnabled(1, false);
session.brush(120, 80, 18, "erase"); // hand retouch, source pixel coordinates
const canvas = session.toCanvas({ sharp: 14 });
const jpg = await session.export({
  background: { blur: true },
  type: "image/jpeg",
  quality: 0.92,
});
```

| Option                                                  | Meaning                                                                                                          |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `preset`                                                | `'photo'` (default, subject cutout) or `'poster'` (keep all content on flat graphics)                            |
| `maxSize`                                               | Longest side in px, bigger images are downscaled. Default `1600`                                                 |
| `sharp`, `clean`, `trim`, `tol`, `split`, `sensitivity` | Fine tuning                                                                                                      |
| `background`                                            | `'transparent'` (default), any CSS colour, `{ gradient: [a, b] }`, `{ image: url \| element }`, `{ blur: true }` |
| `type`, `quality`                                       | Output: `image/png` (default), `image/jpeg`, `image/webp`                                                        |

Runtime options (`createBgRemover` / `provideBgRemover` / `useBackgroundRemover`): `modelUrl`, `ortUrl`, `wasmPaths`, `ort` (bring your own onnxruntime), `model` (bytes), `onProgress`.

## Self-hosting (offline, no CDN)

```bash
npm i -D onnxruntime-web@1.17.3
npx serotask-bg-remover copy-assets public/serotask
```

```ts
createBgRemover({
  modelUrl: "/serotask/u2netp.onnx",
  ortUrl: "/serotask/ort/ort.min.js",
});
```

Serve `.wasm` files as `application/wasm` (all modern hosts do).

## Troubleshooting

**`Could not load onnxruntime-web from http://localhost:.../serotask/ort/ort.min.js`**
The self-hosted files are missing, so the URL returns 404. Fix, in this order:

1. Copy the files into the folder your dev server serves (`public/` for Vite, Next.js and Angular):
   `npx serotask-bg-remover copy-assets public/serotask`
2. Check that `public/serotask/ort/ort.min.js` and `public/serotask/u2netp.onnx` exist, then restart the dev server.
3. Or skip self-hosting: remove `modelUrl` / `ortUrl` and the CDN defaults are used.

If a self-hosted file is missing, the package now falls back to the CDN automatically and prints a console warning that tells you what to copy.

## Good to know

- Browser only. Call it from event handlers / `useEffect`, not during server rendering.
- Single-threaded WASM: no `SharedArrayBuffer` or COOP/COEP headers required.
- About 1 to 3 seconds for a 1600 px image on a laptop.
- Model: U2-Net (small). Great for people, products and animals; very busy scenes may need the retouch tools.
- Licences: MIT code, U2-Net is Apache-2.0, see `THIRD_PARTY_NOTICES.md`.

## Author

Built by [Satendra Rajput](https://satendra2rajput.com) · [serotask.com](https://serotask.com)

Found a bug or want a feature? [Open an issue](https://github.com/serotask/qr-code-generator/issues).

## License

MIT © Satendra Rajput
