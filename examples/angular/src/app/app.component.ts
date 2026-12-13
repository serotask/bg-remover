import { Component, inject, signal } from '@angular/core';
import { BG_REMOVER } from '@serotask/ngx-bg-remover';

@Component({
  selector: 'app-root',
  standalone: true,
  template: `
    <main style="font-family:system-ui;max-width:720px;margin:40px auto;padding:16px">
      <h1 style="display:flex;align-items:center;gap:10px"><img src="logo.png" width="36" height="36" alt="Serotask"> Serotask BG Remover (Angular)</h1>
      <label>Background:
        <select #bg><option value="transparent">Transparent</option><option value="#ffffff">White</option><option value="#2563eb">Blue</option></select>
      </label>
      <input type="file" accept="image/*" (change)="onFile($event, bg.value)">
      <p>Status: <b>{{ status() }}</b></p>
      @if (url()) {
        <img [src]="url()" alt="Result" style="max-width:100%;background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/20px 20px">
        <p><a [href]="url()" download="no-bg.png">Download PNG</a></p>
      }
    </main>`,
})
export class AppComponent {
  private readonly remover = inject(BG_REMOVER);
  readonly status = signal('idle');
  readonly url = signal('');

  async onFile(e: Event, background: string): Promise<void> {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try {
      this.status.set('working…');
      const blob = await this.remover.remove(file, { background });   // the whole feature in one line
      this.url.set(URL.createObjectURL(blob));
      this.status.set('done');
    } catch (err) { this.status.set('error: ' + (err as Error).message); }
  }
}
