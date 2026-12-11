import { Directive, ElementRef, afterNextRender, inject, DestroyRef } from '@angular/core';

/**
 * Mascota que asoma desde abajo con rebote cuando entra en pantalla.
 * Si no hay IntersectionObserver, se muestra directo.
 * Los estilos (.peek / .peek.in) están en styles.scss.
 */
@Directive({
  selector: '[appPeek]',
  host: { class: 'peek' },
})
export class PeekDirective {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        el.classList.add('in');
        return;
      }
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              el.classList.add('in');
              io.disconnect();
            }
          }
        },
        { threshold: 0.25, rootMargin: '0px 0px -8% 0px' },
      );
      io.observe(el);
      destroyRef.onDestroy(() => io.disconnect());
    });
  }
}
