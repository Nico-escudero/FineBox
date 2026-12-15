import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Categoria, Product } from '../models/product.model';
import { ProductsService } from './products.service';

export interface CartItem {
  id: string;
  categoria: Categoria;
  marca: string;
  nombre: string;
  foto?: string;
  /** Precio unitario en pesos. Sin precio: se confirma por WhatsApp. */
  precio?: number;
  /** Unidades disponibles: la cantidad nunca pasa de acá. */
  stock?: number;
  cantidad: number;
}

const CLAVE = 'finebox-carrito';
/** Tope cuando no se sabe el stock. */
export const MAX_CANTIDAD = 99;

/** Cuántas unidades de un producto se pueden tener en el carrito. */
export function maximoDe(p: { stock?: number }): number {
  return Math.max(0, Math.min(MAX_CANTIDAD, p.stock ?? MAX_CANTIDAD));
}

/**
 * Carrito del sitio. Vive en el navegador (localStorage): no hay cuentas ni
 * pagos; el pedido se manda armado por WhatsApp.
 * La cantidad de cada producto queda siempre entre 1 y su stock.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly products = inject(ProductsService);

  private readonly _items = signal<CartItem[]>(leer());
  readonly items = this._items.asReadonly();
  readonly abierto = signal(false);
  /** Sube con cada "Agregar": el botón del carrito lo usa para hacer un saltito. */
  readonly pulso = signal(0);
  /** Aviso cuando al volver se ajustó el carrito porque cambió el stock. */
  readonly aviso = signal<string | null>(null);

  readonly unidades = computed(() => this._items().reduce((s, i) => s + i.cantidad, 0));
  readonly total = computed(() =>
    this._items().reduce((s, i) => s + (i.precio ?? 0) * i.cantidad, 0),
  );
  readonly sinPrecio = computed(() => this._items().filter((i) => i.precio === undefined).length);

  constructor() {
    effect(() => guardar(this._items()));
    // Cuando llega el catálogo se actualizan precios y stock; si ya no hay
    // tantas unidades, se baja la cantidad, y si no hay ninguna, se saca.
    effect(() => {
      const lista = this.products.products();
      if (!lista.length) return;
      // untracked: este efecto escribe el carrito; si además lo leyera con
      // seguimiento, se volvería a disparar solo, sin fin, y colgaría la página.
      untracked(() => this.sincronizar(lista));
    });
  }

  private sincronizar(lista: Product[]): void {
    const porId = new Map(lista.map((p) => [p.id, p]));
    let ajustados = 0;
    const nuevos: CartItem[] = [];
    for (const i of this._items()) {
      const p = porId.get(i.id);
      const max = p ? maximoDe(p) : 0;
      if (!p || max === 0) {
        ajustados++;
        continue;
      }
      if (i.cantidad > max) ajustados++;
      nuevos.push({
        ...i,
        marca: p.marca,
        nombre: p.nombre,
        foto: p.foto,
        precio: p.precio,
        stock: p.stock,
        cantidad: Math.min(i.cantidad, max),
      });
    }
    this._items.set(nuevos);
    if (ajustados)
      this.aviso.set('Ajustamos tu carrito: algunos productos ya no tienen tantas unidades.');
  }

  cantidadDe(id: string): number {
    return this._items().find((i) => i.id === id)?.cantidad ?? 0;
  }

  /** Cuántas unidades más de este producto se pueden agregar. */
  disponiblePara(p: Product): number {
    return Math.max(0, maximoDe(p) - this.cantidadDe(p.id));
  }

  /** Agrega hasta donde alcance el stock. Devuelve cuántas unidades entraron. */
  agregar(p: Product, cantidad = 1): number {
    const n = Math.min(Math.floor(cantidad), this.disponiblePara(p));
    if (n <= 0) return 0;
    this._items.update((items) => {
      const actual = items.find((i) => i.id === p.id);
      if (actual) {
        return items.map((i) =>
          i.id === p.id ? { ...i, stock: p.stock, cantidad: i.cantidad + n } : i,
        );
      }
      return [
        ...items,
        {
          id: p.id,
          categoria: p.categoria,
          marca: p.marca,
          nombre: p.nombre,
          foto: p.foto,
          precio: p.precio,
          stock: p.stock,
          cantidad: n,
        },
      ];
    });
    this.pulso.update((v) => v + 1);
    return n;
  }

  /** Cambia la cantidad, siempre entre 1 y el stock. Para sacarlo, quitar(). */
  cambiar(id: string, cantidad: number): void {
    this._items.update((items) =>
      items.map((i) =>
        i.id === id
          ? { ...i, cantidad: Math.max(1, Math.min(maximoDe(i), Math.floor(cantidad))) }
          : i,
      ),
    );
  }

  quitar(id: string): void {
    this._items.update((items) => items.filter((i) => i.id !== id));
  }

  vaciar(): void {
    this._items.set([]);
    this.aviso.set(null);
  }
}

function leer(): CartItem[] {
  try {
    const raw = localStorage.getItem(CLAVE);
    const data: unknown = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(data)) return [];
    return data
      .filter(
        (i): i is CartItem =>
          !!i &&
          typeof i.id === 'string' &&
          typeof i.nombre === 'string' &&
          Number.isInteger(i.cantidad) &&
          i.cantidad > 0,
      )
      .map((i) => ({ ...i, cantidad: Math.min(i.cantidad, maximoDe(i)) }))
      .filter((i) => i.cantidad > 0);
  } catch {
    return [];
  }
}

function guardar(items: CartItem[]): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(items));
  } catch {
    // Modo privado o sin espacio: el carrito sigue andando en memoria.
  }
}
