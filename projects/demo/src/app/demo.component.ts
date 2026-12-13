import { Component, ElementRef, OnInit, inject, signal, viewChild } from '@angular/core';
import { BG_REMOVER } from '@serotask/ngx-bg-remover';

interface Row { url: string; size: number; }
const kb = (n: number): string => (n / 1024).toFixed(0) + ' KB';

/**
 * Developer demo. Two real-world uses of the headless package:
 *   1. clean the image in the browser BEFORE it is saved to a database / API
 *   2. use the cutout as a layer inside your own editor
 * The package has no UI: everything you see here is this demo's own design.
 */
@Component({
  selector: 'app-demo',
  standalone: true,
  styleUrl: './demo.component.css',
  template: `
<header>
  <img src="logo.png" alt="Serotask" width="38" height="38">
  <div><h1>Serotask BG Remover · developer demo</h1><p>Headless npm package: you bring the design</p></div>
  <span class="sp"></span>
  <a class="btn" href="https://www.npmjs.com/package/@serotask/ngx-bg-remover" target="_blank" rel="noopener">npm</a>
  <a class="btn" href="https://github.com/serotask/bg-remover" target="_blank" rel="noopener">GitHub</a>
  <a class="btn pri" href="https://serotask.com/image/photo-editor" target="_blank" rel="noopener">Full editor on serotask.com →</a>
</header>

<main>
  <div class="tabs">
    <button [class.on]="tab() === 'db'" (click)="tab.set('db')">1. Remove before saving to a database</button>
    <button [class.on]="tab() === 'ed'" (click)="tab.set('ed')">2. Inside your own editor</button>
  </div>
  <span class="pill">{{ status() }}</span>

  @if (tab() === 'db') {
  <div class="grid">
    <section class="card">
      <h2>Product upload form (your UI)</h2>
      <div class="row"><input type="file" accept="image/*" [disabled]="!ready()" (change)="onDbFile($event)"><button [disabled]="!ready()" (click)="useSample()">Use sample image</button></div>
      @if (original()) {
        <div class="pair"><img [src]="original()" alt="Original"><img [src]="cleaned()" alt="Cleaned"></div>
      }
      <div class="row"><button class="pri" [disabled]="!cutout()" (click)="save()">Save to database</button><span class="note">{{ info() }}</span></div>
      <h2>Saved records (IndexedDB stands in for your DB)</h2>
      <div class="thumbs">
        @for (r of rows(); track r.url; let i = $index) { <figure><img [src]="r.url" alt="saved"><figcaption>#{{ i + 1 }} · {{ kb(r.size) }}</figcaption></figure> }
        @empty { <span class="note">Nothing saved yet.</span> }
      </div>
    </section>
    <section class="card">
      <h2>The code behind it</h2>
<pre>private readonly remover = inject(BG_REMOVER);

async onSubmit(file: File) {{ '{' }}
  // 1. remove the background in the browser
  const cutout = await this.remover.remove(file);   // Blob (PNG)

  // 2. save only the clean image: your API, S3, DB ...
  const body = new FormData();
  body.append('image', cutout, 'product.png');
  await fetch('/api/products', {{ '{' }} method: 'POST', body {{ '}' }});
{{ '}' }}</pre>
      <p class="note">Only the cleaned image reaches your server: smaller storage, consistent product photos. The original never leaves the user's device.</p>
    </section>
  </div>
  } @else {
  <div class="grid">
    <section class="card">
      <h2>Mini editor (your UI): drag the cutout</h2>
      <canvas #ed width="800" height="500"
        (pointerdown)="down($event)" (pointermove)="move($event)" (pointerup)="drag = null"></canvas>
      <div class="row">
        <input type="file" accept="image/*" [disabled]="!ready()" (change)="onEdFile($event)">
        <button [disabled]="!ready()" (click)="useSample()">Use sample image</button>
        <span class="note">Background:</span>
        @for (c of colors; track c) { <button class="sw" [style.background]="c" (click)="setBg(c)" [attr.aria-label]="c"></button> }
        <button class="sw" style="background:linear-gradient(#a1c4fd,#c2e9fb)" (click)="setBg('grad')" aria-label="gradient"></button>
      </div>
      <div class="row">
        <label class="note">Size <input type="range" min="20" max="200" [value]="scale() * 100" (input)="setScale($event)"></label>
        <input class="txt" placeholder="Add title text" (input)="setTitle($event)">
        <button [disabled]="!layer" (click)="download()">Download PNG</button>
      </div>
    </section>
    <section class="card">
      <h2>The code behind it</h2>
<pre>const session = await this.remover.process(file);

// transparent cutout as a normal canvas
const layer = session.toCanvas();

// use it like any other layer in YOUR editor
ctx.fillStyle = bgColor;  ctx.fillRect(0, 0, W, H);
ctx.drawImage(layer, x, y, w, h);

// Fabric.js:  canvas.add(new fabric.Image(layer))
// Konva:      new Konva.Image({{ '{' }} image: layer {{ '}' }})
// Retouch:    session.brush(x, y, r, 'erase' | 'restore')
//             session.setObjectEnabled(i, false)</pre>
      <p class="note">Any canvas based editor can take the cutout as a layer. Want a ready-made editor? Use
        <a href="https://serotask.com/image/photo-editor" target="_blank" rel="noopener">serotask.com/image/photo-editor</a>.</p>
    </section>
  </div>
  }
</main>`,
})
export class DemoComponent implements OnInit {
  private readonly remover = inject(BG_REMOVER);
  private readonly edRef = viewChild<ElementRef<HTMLCanvasElement>>('ed');
  readonly kb = kb;
  readonly colors = ['#ffffff', '#2563eb', '#f43f5e', '#10b981'];

  readonly tab = signal<'db' | 'ed'>('db');
  readonly ready = signal(false);
  readonly status = signal('Loading model…');
  // tab 1
  readonly original = signal('');
  readonly cleaned = signal('');
  readonly info = signal('');
  readonly cutout = signal<Blob | null>(null);
  readonly rows = signal<Row[]>([]);
  // tab 2
  readonly scale = signal(1);
  layer: HTMLCanvasElement | null = null;
  drag: { ox: number; oy: number; px: number; py: number } | null = null;
  private pos = { x: 400, y: 260 };
  private bg = '#ffffff';
  private title = '';

  ngOnInit(): void {
    this.remover.init().then(
      () => { this.ready.set(true); this.status.set('Ready. Everything runs in your browser.'); },
      (e: Error) => this.status.set('Failed: ' + e.message),
    );
    void this.loadRows();
  }

  // ---------- 1. remove before saving ----------
  onDbFile(e: Event): Promise<void> { const f = (e.target as HTMLInputElement).files?.[0]; return f ? this.runDb(f) : Promise.resolve(); }
  async useSample(): Promise<void> {
    const blob = await (await fetch('sample.jpg')).blob();
    const file = new File([blob], 'sample.jpg', { type: 'image/jpeg' });
    return this.tab() === 'db' ? this.runDb(file) : this.runEd(file);
  }
  async runDb(file: File): Promise<void> {
    try {
    this.status.set('Removing background…'); this.cutout.set(null);
    const t0 = performance.now();
    const blob = await this.remover.remove(file);
    this.original.set(URL.createObjectURL(file)); this.cleaned.set(URL.createObjectURL(blob));
    this.cutout.set(blob); this.info.set(`original ${kb(file.size)} → cleaned ${kb(blob.size)}`);
    this.status.set(`Done in ${Math.round(performance.now() - t0)} ms`);
    } catch (e) { this.cutout.set(null); this.info.set(''); this.status.set('Error: ' + (e as Error).message); }
  }
  private db(): Promise<IDBDatabase> {
    return new Promise((res, rej) => {
      const r = indexedDB.open('serotask-demo', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('products', { autoIncrement: true });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  }
  async save(): Promise<void> {
    const blob = this.cutout(); if (!blob) return;
    const tx = (await this.db()).transaction('products', 'readwrite');
    tx.objectStore('products').add({ image: blob, savedAt: Date.now() });
    await new Promise(r => { tx.oncomplete = r; });
    this.cutout.set(null); this.status.set('Saved the cleaned image to the database.');
    await this.loadRows();
  }
  private async loadRows(): Promise<void> {
    const store = (await this.db()).transaction('products').objectStore('products');
    const all = await new Promise<{ image: Blob }[]>(r => { const q = store.getAll(); q.onsuccess = () => r(q.result); });
    this.rows.set(all.map(x => ({ url: URL.createObjectURL(x.image), size: x.image.size })));
  }

  // ---------- 2. inside an editor ----------
  onEdFile(e: Event): Promise<void> { const f = (e.target as HTMLInputElement).files?.[0]; return f ? this.runEd(f) : Promise.resolve(); }
  async runEd(file: File): Promise<void> {
    try {
      this.status.set('Removing background…');
      const session = await this.remover.process(file);
      this.layer = session.toCanvas();                 // transparent cutout = a normal canvas layer
      this.pos = { x: 400, y: 260 }; this.status.set('Cutout added as a layer. Drag it.'); this.draw();
    } catch (e) { this.status.set('Error: ' + (e as Error).message); }
  }
  setBg(c: string): void { this.bg = c; this.draw(); }
  setScale(e: Event): void { this.scale.set(+(e.target as HTMLInputElement).value / 100); this.draw(); }
  setTitle(e: Event): void { this.title = (e.target as HTMLInputElement).value; this.draw(); }
  private pt(e: PointerEvent): { x: number; y: number } {
    const cv = this.edRef()!.nativeElement, r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height };
  }
  down(e: PointerEvent): void { const p = this.pt(e); this.drag = { ox: p.x, oy: p.y, px: this.pos.x, py: this.pos.y }; this.edRef()!.nativeElement.setPointerCapture(e.pointerId); }
  move(e: PointerEvent): void { if (!this.drag) return; const p = this.pt(e); this.pos = { x: this.drag.px + p.x - this.drag.ox, y: this.drag.py + p.y - this.drag.oy }; this.draw(); }
  draw(): void {
    const cv = this.edRef()?.nativeElement; if (!cv) return;
    const cx = cv.getContext('2d') as CanvasRenderingContext2D;
    if (this.bg === 'grad') { const g = cx.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#a1c4fd'); g.addColorStop(1, '#c2e9fb'); cx.fillStyle = g; } else cx.fillStyle = this.bg;
    cx.fillRect(0, 0, cv.width, cv.height);
    const l = this.layer;
    if (l) { const k = Math.min(cv.width / l.width, cv.height / l.height) * 0.8 * this.scale(), w = l.width * k, h = l.height * k; cx.drawImage(l, this.pos.x - w / 2, this.pos.y - h / 2, w, h); }
    if (this.title) { cx.font = '700 54px system-ui'; cx.textAlign = 'center'; cx.fillStyle = this.bg === '#ffffff' || this.bg === 'grad' ? '#111827' : '#ffffff'; cx.fillText(this.title, cv.width / 2, 80); }
  }
  download(): void {
    this.edRef()!.nativeElement.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'design.png'; a.click(); });
  }
}
