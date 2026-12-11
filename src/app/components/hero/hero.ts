import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { UiStateService } from '../../core/services/ui-state.service';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-hero',
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.ready]': 'ui.ready()' },
})
export class Hero {
  protected readonly ui = inject(UiStateService);
  protected readonly wa = inject(WhatsappService);

  private readonly mascBtn = viewChild.required<ElementRef<HTMLButtonElement>>('masc');
  private readonly mascTilt = viewChild.required<ElementRef<HTMLElement>>('tilt');

  protected readonly promesas = [
    {
      ico: 'globe',
      titulo: 'Importados',
      texto: 'Productos traídos del exterior, de las marcas que buscás.',
    },
    {
      ico: 'boxes',
      titulo: 'Por menor y mayor',
      texto: 'Llevá una unidad o armá tu pedido para revender.',
    },
    {
      ico: 'shield',
      titulo: '100% originales',
      texto: 'Producto original, sin réplicas ni imitaciones.',
    },
    {
      ico: 'truck',
      titulo: 'Envíos a todo el país',
      texto: 'Desde Tandil a cualquier punto de Argentina.',
    },
  ];

  constructor() {
    const destroyRef = inject(DestroyRef);

    // La mascota sigue al mouse (solo con hover real y sin reduced-motion).
    afterNextRender(() => {
      const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!fine || reduced) return;

      const tilt = this.mascTilt().nativeElement;
      const btn = this.mascBtn().nativeElement;
      let raf = 0;
      let lastX = 0;
      let lastY = 0;

      const apply = () => {
        raf = 0;
        const r = btn.getBoundingClientRect();
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        const mx = Math.max(-1, Math.min(1, (lastX - cx) / (window.innerWidth / 2)));
        const my = Math.max(-1, Math.min(1, (lastY - cy) / (window.innerHeight / 2)));
        tilt.style.setProperty('--mx', mx.toFixed(3));
        tilt.style.setProperty('--my', my.toFixed(3));
      };

      const onMove = (e: PointerEvent) => {
        lastX = e.clientX;
        lastY = e.clientY;
        if (!raf) raf = requestAnimationFrame(apply);
      };

      window.addEventListener('pointermove', onMove, { passive: true });
      destroyRef.onDestroy(() => {
        window.removeEventListener('pointermove', onMove);
        cancelAnimationFrame(raf);
      });
    });
  }

  /** Salto con squash & stretch + globito. Reinicia la animación si se toca seguido. */
  protected boing(): void {
    const btn = this.mascBtn().nativeElement;
    btn.classList.remove('boing');
    void btn.offsetWidth;
    btn.classList.add('boing');
  }

  protected boingEnd(e: AnimationEvent): void {
    if (e.animationName.includes('boing')) this.mascBtn().nativeElement.classList.remove('boing');
  }
}
