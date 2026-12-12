#!/usr/bin/env node
// serotask-bg-remover CLI: copies model + onnxruntime-web files into your app so you can self-host them.
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ORT_VERSION = '1.17.3';
const ORT_FILES = ['ort.min.js', 'ort-wasm-simd.wasm'];
const here = dirname(fileURLToPath(import.meta.url));
const [cmd, target] = process.argv.slice(2);

function help() {
  console.log(`serotask-bg-remover

Usage:
  npx serotask-bg-remover copy-assets [folder]

Copies the AI model and the onnxruntime-web runtime into [folder]
(default: public/serotask) so your app can serve them itself (offline, no CDN).`);
}

async function download(url, to) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  writeFileSync(to, Buffer.from(await res.arrayBuffer()));
}

function findOrtDist() {
  // Walk up from the project (and from this package) looking for node_modules/onnxruntime-web/dist
  for (const start of [process.cwd(), here]) {
    let dir = start;
    for (;;) {
      const cand = join(dir, 'node_modules', 'onnxruntime-web', 'dist');
      if (existsSync(join(cand, ORT_FILES[0]))) return cand;
      const up = dirname(dir);
      if (up === dir) break;
      dir = up;
    }
  }
  return null;
}

async function copyAssets(folder = 'public/serotask') {
  const out = resolve(process.cwd(), folder);
  mkdirSync(join(out, 'ort'), { recursive: true });
  copyFileSync(join(here, '..', 'models', 'u2netp.onnx'), join(out, 'u2netp.onnx'));
  console.log('  model   ->', join(folder, 'u2netp.onnx'));
  const dist = findOrtDist();
  for (const f of ORT_FILES) {
    const to = join(out, 'ort', f);
    if (dist) copyFileSync(join(dist, f), to);
    else await download(`https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/${f}`, to);
    console.log('  runtime ->', join(folder, 'ort', f));
  }
  const url = '/' + folder.replace(/^public\//, '').replace(/\\/g, '/');
  console.log(`
Done. Now point the package at these files:

  createBgRemover({
    modelUrl: '${url}/u2netp.onnx',
    ortUrl: '${url}/ort/ort.min.js',
  });
`);
}

try {
  if (cmd === 'copy-assets') await copyAssets(target);
  else { help(); process.exit(cmd ? 1 : 0); }
} catch (e) { console.error(e.message); process.exit(1); }
