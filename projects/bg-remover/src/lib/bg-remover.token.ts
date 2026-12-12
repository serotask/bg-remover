import { EnvironmentProviders, InjectionToken, inject, makeEnvironmentProviders } from '@angular/core';
import { BgRemover } from '@serotask/ngx-bg-remover/core';
import type { BgRemoverOptions } from '@serotask/ngx-bg-remover/core';

/** Optional configuration (asset URLs ...). */
export const BG_REMOVER_OPTIONS = new InjectionToken<BgRemoverOptions>('SEROTASK_BG_REMOVER_OPTIONS');

/**
 * The shared BgRemover instance.
 *
 *   private readonly remover = inject(BG_REMOVER);
 *   const blob = await this.remover.remove(file);
 */
export const BG_REMOVER = new InjectionToken<BgRemover>('SEROTASK_BG_REMOVER', {
  providedIn: 'root',
  factory: () => new BgRemover(inject(BG_REMOVER_OPTIONS, { optional: true }) ?? {}),
});

/** `bootstrapApplication(App, { providers: [provideBgRemover({ modelUrl: 'assets/u2netp.onnx' })] })` */
export function provideBgRemover(options: BgRemoverOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: BG_REMOVER_OPTIONS, useValue: options }]);
}
