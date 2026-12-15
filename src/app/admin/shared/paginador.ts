import { ChangeDetectionStrategy, Component, computed, effect, input, model } from '@angular/core';
import { Icon } from './icon';

export const POR_PAGINA = 15;

/** Recorta una lista a la página pedida (1-based). */
export function paginar<T>(lista: T[], pagina: number, porPagina = POR_PAGINA): T[] {
  const inicio = (pagina - 1) * porPagina;
  return lista.slice(inicio, inicio + porPagina);
}

type Item = number | 'gap';

/** Paginación numerada: ‹ 1 … 4 5 6 … 12 ›. Se oculta si hay una sola página. */
@Component({
  selector: 'ad-paginador',
  imports: [Icon],
  template: `
    @if (paginas() > 1) {
      <nav class="pager" aria-label="Paginación">
        <button type="button" class="pg-btn" [disabled]="pagina() === 1" (click)="ir(pagina() - 1)" aria-label="Página anterior">
          <ad-icon name="izq" />
        </button>
        @for (it of items(); track $index) {
          @if (it === 'gap') {
            <span class="pg-gap" aria-hidden="true">…</span>
          } @else {
            <button
              type="button"
              class="pg-btn num"
              [class.on]="it === pagina()"
              [attr.aria-current]="it === pagina() ? 'page' : null"
              [attr.aria-label]="'Página ' + it"
              (click)="ir(it)"
            >
              {{ it }}
            </button>
          }
        }
        <button type="button" class="pg-btn" [disabled]="pagina() === paginas()" (click)="ir(pagina() + 1)" aria-label="Página siguiente">
          <ad-icon name="der" />
        </button>
      </nav>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Paginador {
  readonly total = input.required<number>();
  readonly porPagina = input(POR_PAGINA);
  readonly pagina = model(1);

  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.total() / this.porPagina())));

  protected readonly items = computed<Item[]>(() => {
    const n = this.paginas();
    const p = this.pagina();
    if (n <= 7) return Array.from({ length: n }, (_, i) => i + 1);
    const desde = Math.max(2, Math.min(p - 1, n - 4));
    const hasta = Math.min(n - 1, Math.max(p + 1, 5));
    const medio = Array.from({ length: hasta - desde + 1 }, (_, i) => desde + i);
    return [1, ...(desde > 2 ? ['gap' as const] : []), ...medio, ...(hasta < n - 1 ? ['gap' as const] : []), n];
  });

  constructor() {
    // Si la lista se achica (filtro, borrado), no quedar en una página vacía.
    effect(() => {
      if (this.pagina() > this.paginas()) this.pagina.set(this.paginas());
    });
  }

  protected ir(p: number): void {
    this.pagina.set(Math.min(Math.max(1, p), this.paginas()));
  }
}
