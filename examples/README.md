# Examples

One minimal app per framework, all using `@serotask/ngx-bg-remover`.

| Folder | Stack | Run |
| --- | --- | --- |
| `angular` | Angular 22, standalone component, `inject(BG_REMOVER)` | `npm install && npm start` |
| `react-vite` | React 19 + Vite, `useBackgroundRemover()` | `npm install && npm run dev` |
| `nextjs` | Next.js App Router, client component | `npm install && npm run dev` |
| `vanilla-js` | Plain HTML + JS, no bundler | `npm install && npm start` |

Each example first runs `serotask-bg-remover copy-assets`, which copies the model and the onnxruntime runtime next to the app
(offline, no CDN). Remove the `modelUrl` / `ortUrl` options to use the CDN defaults instead.

Every example is about 20 lines of real code: load a file, call `remove(file)`, show the Blob.
