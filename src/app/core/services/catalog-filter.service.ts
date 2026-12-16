import { Injectable, computed, inject, signal } from '@angular/core';
import {
  CATEGORIA_LABEL,
  Categoria,
  FiltroCategoria,
  FiltroGenero,
  Product,
  esPerfume,
  estadoDe,
} from '../models/product.model';
import { ProductsService } from './products.service';

export const PAGE_SIZE = 12;

const TECNOLOGIA: Categoria[] = ['celulares', 'parlantes', 'computadoras'];

export interface Chip {
  id: FiltroCategoria;
  label: string;
}

function normalizar(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

function enCategoria(p: Product, f: FiltroCategoria): boolean {
  if (f === 'todo') return true;
  if (f === 'tecnologia') return TECNOLOGIA.includes(p.categoria);
  return p.categoria === f;
}

/** Estado de filtros del catálogo, compartido entre categorías y catálogo. */
@Injectable({ providedIn: 'root' })
export class CatalogFilterService {
  private readonly productsService = inject(ProductsService);

  readonly categoria = signal<FiltroCategoria>('todo');
  readonly genero = signal<FiltroGenero>('todos');
  readonly query = signal('');
  readonly soloStock = signal(false);
  readonly visibles = signal(PAGE_SIZE);

  readonly muestraGenero = computed(() => esPerfume(this.categoria()));

  /** Nombre de cada categoría: el de la base, con respaldo en los conocidos. */
  private readonly nombres = computed(() => {
    const m = new Map<string, string>(Object.entries(CATEGORIA_LABEL));
    for (const c of this.productsService.categorias()) m.set(c.slug, c.nombre);
    return m;
  });

  /** Chips: Todo + las categorías visibles en la web, en el orden de la base. */
  readonly chips = computed<Chip[]>(() => [
    { id: 'todo', label: 'Todo' },
    ...this.productsService.categorias().map((c) => ({ id: c.slug, label: c.nombre })),
  ]);

  nombreCategoria(c: Categoria): string {
    return this.nombres().get(c) ?? c;
  }

  /** Productos que pasan búsqueda y stock (antes de categoría): base de los contadores. */
  private readonly base = computed(() => {
    const q = normalizar(this.query().trim());
    const solo = this.soloStock();
    return this.productsService.products().filter((p) => {
      if (solo && estadoDe(p) === 'pedido') return false;
      if (!q) return true;
      const txt = normalizar(
        `${p.marca} ${p.nombre} ${p.tipo ?? ''} ${this.nombreCategoria(p.categoria)}`,
      );
      return q.split(/\s+/).every((t) => txt.includes(t));
    });
  });

  readonly contadores = computed(() => {
    const base = this.base();
    const out: Record<string, number> = {};
    for (const chip of this.chips()) out[chip.id] = base.filter((p) => enCategoria(p, chip.id)).length;
    return out;
  });

  readonly filtrados = computed(() => {
    const cat = this.categoria();
    const gen = this.genero();
    return this.base().filter(
      (p) => enCategoria(p, cat) && (gen === 'todos' || !esPerfume(cat) || p.genero === gen),
    );
  });

  readonly paginados = computed(() => this.filtrados().slice(0, this.visibles()));
  readonly restantes = computed(() => Math.max(0, this.filtrados().length - this.visibles()));
  readonly categoriaLabel = computed(() => {
    const f = this.categoria();
    if (f === 'todo') return 'Todo';
    if (f === 'tecnologia') return 'Tecnología';
    return this.nombreCategoria(f);
  });

  setCategoria(c: FiltroCategoria): void {
    this.categoria.set(c);
    // Al salir de perfumes, el filtro de género vuelve a Todos.
    if (!esPerfume(c)) this.genero.set('todos');
    this.visibles.set(PAGE_SIZE);
  }

  setGenero(g: FiltroGenero): void {
    this.genero.set(g);
    this.visibles.set(PAGE_SIZE);
  }

  setQuery(q: string): void {
    this.query.set(q);
    this.visibles.set(PAGE_SIZE);
  }

  setSoloStock(v: boolean): void {
    this.soloStock.set(v);
    this.visibles.set(PAGE_SIZE);
  }

  verMas(): void {
    this.visibles.update((v) => v + PAGE_SIZE);
  }
}
