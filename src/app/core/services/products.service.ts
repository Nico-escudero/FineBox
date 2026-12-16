import { Injectable, inject, signal } from '@angular/core';
import { CategoriaSitio, Product } from '../models/product.model';
import { ProductsSource } from './products-source';

/**
 * Estado del catálogo para los componentes. No sabe de dónde vienen los
 * datos: delega en ProductsSource (local hoy, Supabase mañana).
 */
@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly source = inject(ProductsSource);

  private readonly _products = signal<Product[]>([]);
  private readonly _categorias = signal<CategoriaSitio[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly products = this._products.asReadonly();
  readonly categorias = this._categorias.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  private loaded = false;

  async load(force = false): Promise<void> {
    if (this.loaded && !force) return;
    this._loading.set(true);
    this._error.set(null);
    try {
      const [products, categorias] = await Promise.all([
        this.source.fetchAll(),
        this.source.fetchCategorias(),
      ]);
      this._products.set(products);
      this._categorias.set(categorias);
      this.loaded = true;
    } catch (e) {
      console.error(e);
      this._error.set(
        'No pudimos cargar el catálogo. Escribinos por WhatsApp y te pasamos lo que hay.',
      );
    } finally {
      this._loading.set(false);
    }
  }
}
