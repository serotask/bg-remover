'use client'; // the hook runs in the browser only

import { useBackgroundRemover } from '@serotask/ngx-bg-remover/react';

export default function Page() {
  const { status, progress, error, resultUrl, remove } = useBackgroundRemover({
    modelUrl: '/serotask/u2netp.onnx',   // zero config also works: leave options empty to use the CDN
    ortUrl: '/serotask/ort/ort.min.js',
  });

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '40px auto', padding: 16 }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src="/logo.png" width={36} height={36} alt="Serotask" /> Serotask BG Remover (Next.js)
      </h1>
      <input type="file" accept="image/*" onChange={e => { const f = e.target.files?.[0]; if (f) remove(f).catch(() => {}); }} />
      <p>Status: <b>{status}</b>{status === 'loading' && ` ${Math.round(progress * 100)}%`}</p>
      {error && <p style={{ color: 'crimson' }}>{error.message}</p>}
      {resultUrl && <img src={resultUrl} alt="Result" style={{ maxWidth: '100%', background: '#eee' }} />}
    </main>
  );
}
