import { DOCUMENT, Injectable, inject } from '@angular/core';

/** Bloquea el scroll del body. Admite varios pedidos simultáneos (loader + modal). */
@Injectable({ providedIn: 'root' })
export class ScrollLockService {
  private readonly doc = inject(DOCUMENT);
  private count = 0;

  lock(): void {
    this.count += 1;
    if (this.count > 1) return;
    const body = this.doc.body;
    const gap = window.innerWidth - this.doc.documentElement.clientWidth;
    if (gap > 0) body.style.paddingRight = `${gap}px`;
    // En <html>, no en <body>: si el body pasa a tener overflow propio se vuelve
    // el contenedor del scroll y los elementos sticky (barra lateral del panel)
    // saltan de lugar.
    this.doc.documentElement.classList.add('is-locked');
  }

  unlock(): void {
    if (this.count === 0) return;
    this.count -= 1;
    if (this.count > 0) return;
    const body = this.doc.body;
    this.doc.documentElement.classList.remove('is-locked');
    body.style.paddingRight = '';
  }
}
