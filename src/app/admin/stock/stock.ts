import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import {
  AdminStore,
  ESTADO_LABEL,
  ProductoAdmin,
  estadoStock,
  nombreCompleto,
} from '../shared/admin-store.service';
import { ConfirmService } from '../shared/confirm.service';
import { normalizar } from '../shared/csv';
import { Icon } from '../shared/icon';
import { Paginador, paginar } from '../shared/paginador';
import { ProductDrawer } from './product-drawer';

type Filtro = 'todos' | 'ultimas' | 'sin-stock' | 'ocultos' | 'incompletos';

@Component({
  selector: 'ad-stock',
  imports: [Icon, ProductDrawer, Paginador],
  templateUrl: './stock.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Stock {
  protected readonly store = inject(AdminStore);
  private readonly router = inject(Router);
  private readonly confirm = inject(ConfirmService);

  /** ?filtro=sin-stock | ultimas | ocultos (desde el Resumen). */
  readonly filtro = input<string>();

  protected readonly query = signal('');
  protected readonly categoria = signal<number | 0>(0);
  protected readonly seg = signal<Filtro>('todos');
  protected readonly editandoId = signal<string | null>(null);
  protected readonly pagina = signal(1);
  /** Fila que se está eliminando. */
  protected readonly eliminandoId = signal<string | null>(null);
  protected readonly estadoLabel = ESTADO_LABEL;
  protected readonly estado = estadoStock;
  protected readonly nombre = nombreCompleto;

  protected readonly segmentos: { id: Filtro; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'ultimas', label: 'Últimas unidades' },
    { id: 'sin-stock', label: 'Sin stock' },
    { id: 'ocultos', label: 'No se ven en la web' },
    { id: 'incompletos', label: 'Incompletos' },
  ];

  protected readonly filtrados = computed(() => {
    const q = normalizar(this.query());
    const cat = this.categoria();
    const seg = this.seg();
    return this.store
      .productos()
      .filter((p) => !cat || p.categoria_id === cat)
      .filter((p) =>
        seg === 'ultimas'
          ? p.stock > 0 && p.stock <= 2
          : seg === 'sin-stock'
            ? p.stock === 0
            : seg === 'ocultos'
              ? this.store.motivoOculto(p) !== null
              : seg === 'incompletos'
                ? this.store.faltantes().has(p.id)
                : true,
      )
      .filter((p) => !q || normalizar(`${p.marca ?? ''} ${p.nombre} ${this.store.categoriaNombre(p.categoria_id)}`).includes(q));
  });

  protected readonly visibles = computed(() => paginar(this.filtrados(), this.pagina()));

  protected readonly editando = computed(() => {
    const id = this.editandoId();
    return id ? (this.store.productos().find((p) => p.id === id) ?? null) : null;
  });

  constructor() {
    effect(() => {
      const f = this.filtro();
      if (f === 'sin-stock' || f === 'ultimas' || f === 'ocultos' || f === 'incompletos') {
        this.seg.set(f);
        untracked(() => this.pagina.set(1));
      }
    });
  }

  protected setSeg(f: Filtro): void {
    this.seg.set(f);
    this.pagina.set(1);
    // La URL refleja el filtro, así "Ver lo que falta" y volver atrás funcionan.
    void this.router.navigate([], { queryParams: { filtro: f === 'todos' ? null : f }, replaceUrl: true });
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
    this.pagina.set(1);
  }

  protected onCategoria(e: Event): void {
    this.categoria.set(Number((e.target as HTMLSelectElement).value));
    this.pagina.set(1);
  }

  protected foto(p: ProductoAdmin): string | null {
    return p.fotos.length ? this.store.fotoUrl(p.fotos[0].path) : null;
  }

  protected mover(p: ProductoAdmin, delta: 1 | -1): void {
    void this.store.moverStock(p.id, delta, 'ajuste');
  }

  protected onVisible(p: ProductoAdmin, e: Event): void {
    void this.store.setVisible(p.id, (e.target as HTMLInputElement).checked);
  }

  protected async eliminar(p: ProductoAdmin): Promise<void> {
    const ok = await this.confirm.pedir({
      titulo: `¿Eliminar “${this.nombre(p)}”?`,
      texto: 'Se borra el producto, su costo, sus fotos y su historial de stock. No se puede deshacer.',
    });
    if (!ok) return;
    this.eliminandoId.set(p.id);
    await this.store.eliminarProducto(p.id);
    this.eliminandoId.set(null);
  }

  protected abrir(p: ProductoAdmin): void {
    this.editandoId.set(p.id);
  }
}
