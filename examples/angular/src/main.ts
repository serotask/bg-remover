import { bootstrapApplication } from '@angular/platform-browser';
import { provideBgRemover } from '@serotask/ngx-bg-remover';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    // Zero config also works: remove the options to load the model from the CDN.
    // Here we use the self-hosted copies made by `npm run assets`.
    provideBgRemover({ modelUrl: 'serotask/u2netp.onnx', ortUrl: 'serotask/ort/ort.min.js' }),
  ],
});
