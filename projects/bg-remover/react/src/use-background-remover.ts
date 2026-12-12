import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BgRemover, type BgRemoverOptions, type BgSession, type ImageInput, type RemoveOptions, type SessionOptions } from '@serotask/ngx-bg-remover/core';
import type { LoadProgress } from '@serotask/ngx-bg-remover/core';

export type BgStatus = 'idle' | 'loading' | 'ready' | 'processing' | 'done' | 'error';

export interface UseBackgroundRemover {
  status: BgStatus;
  /** Model download progress 0..1 (only while `status === 'loading'`). */
  progress: number;
  error: Error | null;
  /** Object URL of the latest result. Revoked automatically. */
  resultUrl: string | null;
  resultBlob: Blob | null;
  /** Remove the background and return the image. Also updates `resultUrl`. */
  remove(input: ImageInput, options?: RemoveOptions): Promise<Blob>;
  /** Advanced: get a session (retouch, object picking, backgrounds ...). */
  process(input: ImageInput, options?: SessionOptions): Promise<BgSession>;
  /** Start downloading the model early (e.g. on hover). */
  preload(): Promise<void>;
  reset(): void;
  remover: BgRemover;
}

/**
 * React / Next.js hook. Client-side only: nothing runs on the server,
 * the model is loaded lazily on first use (or call `preload()`).
 */
export function useBackgroundRemover(options: BgRemoverOptions = {}): UseBackgroundRemover {
  const [status, setStatus] = useState<BgStatus>('idle');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<Error | null>(null);
  const [resultBlob, setResultBlob] = useState<Blob | null>(null);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const optRef = useRef(options); optRef.current = options;

  const remover = useMemo(() => new BgRemover({
    ...optRef.current,
    onProgress: (p: LoadProgress) => { setProgress(p.total ? p.loaded / p.total : 0); optRef.current.onProgress?.(p); },
  }),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  []);

  useEffect(() => () => { setResultUrl(u => { if (u) URL.revokeObjectURL(u); return null; }); }, []);

  const preload = useCallback(async () => {
    if (remover.ready) { setStatus(s => (s === 'idle' ? 'ready' : s)); return; }
    setStatus('loading');
    try { await remover.init(); setStatus('ready'); }
    catch (e) { setError(e as Error); setStatus('error'); throw e; }
  }, [remover]);

  const remove = useCallback(async (input: ImageInput, o?: RemoveOptions) => {
    setError(null);
    try {
      if (!remover.ready) { setStatus('loading'); await remover.init(); }
      setStatus('processing');
      const blob = await remover.remove(input, o);
      setResultBlob(blob);
      setResultUrl(prev => { if (prev) URL.revokeObjectURL(prev); return URL.createObjectURL(blob); });
      setStatus('done');
      return blob;
    } catch (e) { setError(e as Error); setStatus('error'); throw e; }
  }, [remover]);

  const process = useCallback(async (input: ImageInput, o?: SessionOptions) => {
    if (!remover.ready) { setStatus('loading'); await remover.init(); }
    setStatus('processing');
    try { const s = await remover.process(input, o); setStatus('done'); return s; }
    catch (e) { setError(e as Error); setStatus('error'); throw e; }
  }, [remover]);

  const reset = useCallback(() => {
    setResultBlob(null); setError(null);
    setResultUrl(prev => { if (prev) URL.revokeObjectURL(prev); return null; });
    setStatus(remover.ready ? 'ready' : 'idle');
  }, [remover]);

  return { status, progress, error, resultUrl, resultBlob, remove, process, preload, reset, remover };
}

export { BgRemover, createBgRemover, removeBackground } from '@serotask/ngx-bg-remover/core';
export type { BgRemoverOptions, BgSession, ImageInput, RemoveOptions, SessionOptions } from '@serotask/ngx-bg-remover/core';
