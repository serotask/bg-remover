import { bootstrapApplication } from '@angular/platform-browser';
import { provideBgRemover } from '@serotask/ngx-bg-remover';
import { DemoComponent } from './app/demo.component';

bootstrapApplication(DemoComponent, {
  providers: [
    // Self-hosted copies created by `npm run assets` (npx serotask-bg-remover copy-assets).
    // Relative URLs resolve against <base href>, so this also works on GitHub Pages sub-paths.
    provideBgRemover({ modelUrl: 'serotask/u2netp.onnx', ortUrl: 'serotask/ort/ort.min.js' }),
  ],
}).catch(err => console.error(err));
