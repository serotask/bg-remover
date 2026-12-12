import { ChangeEvent, useState } from 'react';
import { useBackgroundRemover } from '@serotask/ngx-bg-remover/react';

export default function App() {
  // Zero config also works (model + runtime come from the jsDelivr CDN).
  // Here we use the self-hosted copies made by `npm run assets`.
  const { status, progress, error, resultUrl, remove, preload } = useBackgroundRemover({
    modelUrl: '/serotask/u2netp.onnx',
    ortUrl: '/serotask/ort/ort.min.js',
  });
  const [bg, setBg] = useState('transparent');

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) remove(file, { background: bg }).catch(() => {});
  };

  return (
    <main style={{ fontFamily: 'system-ui', maxWidth: 720, margin: '40px auto', padding: 16 }}>
      <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <img src="/logo.png" width={36} height={36} alt="Serotask" /> Serotask BG Remover (React)
      </h1>
      <label>Background:{' '}
        <select value={bg} onChange={e => setBg(e.target.value)}>
          <option value="transparent">Transparent</option><option value="#ffffff">White</option>
          <option value="#2563eb">Blue</option><option value="#f43f5e">Rose</option>
        </select>
      </label>{' '}
      <input type="file" accept="image/*" onMouseEnter={preload} onChange={onFile} />
      <p>Status: <b>{status}</b>{status === 'loading' && ` ${Math.round(progress * 100)}%`}</p>
      {error && <p style={{ color: 'crimson' }}>{error.message}</p>}
      {resultUrl && (
        <>
          <img src={resultUrl} alt="Result" style={{ maxWidth: '100%', background: 'repeating-conic-gradient(#ddd 0 25%, #fff 0 50%) 0 0/20px 20px' }} />
          <p><a href={resultUrl} download="no-bg.png">Download PNG</a></p>
        </>
      )}
    </main>
  );
}
