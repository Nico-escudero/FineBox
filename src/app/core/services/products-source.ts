import { CategoriaSitio, Product } from '../models/product.model';

/**
 * Contrato de la fuente de datos del catálogo público.
 *
 * Implementaciones:
 *  - LocalProductsSource: JSON local (products.ts).
 *  - SupabaseProductsSource (en uso): lee la vista `catalogo_publico`
 *    y mapea cada fila a Product. Se registra en app.config.ts.
 */
export abstract class ProductsSource {
  abstract fetchAll(): Promise<Product[]>;
  /** Categorías visibles en el sitio, ordenadas. */
  abstract fetchCategorias(): Promise<CategoriaSitio[]>;
}
