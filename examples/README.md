# Examples

Minimal apps that use `@serotask/ngx-bg-remover`.

| Folder | Stack |
| --- | --- |
| `react-vite` | React 19 + Vite |
| `nextjs` | Next.js (App Router) |

```bash
cd examples/react-vite   # or examples/nextjs
npm install
npm run dev
```

`npm run dev` first runs `serotask-bg-remover copy-assets public/serotask`, which copies the model and the
onnxruntime runtime next to your app (offline, no CDN). Remove the `modelUrl` / `ortUrl` options to use the CDN defaults instead.
