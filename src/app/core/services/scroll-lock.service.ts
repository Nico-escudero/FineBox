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
    body.classList.add('is-locked');
  }

  unlock(): void {
    if (this.count === 0) return;
    this.count -= 1;
    if (this.count > 0) return;
    const body = this.doc.body;
    body.classList.remove('is-locked');
    body.style.paddingRight = '';
  }
}
