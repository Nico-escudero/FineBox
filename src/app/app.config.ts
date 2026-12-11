import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { ProductsSource } from './core/services/products-source';
import { LocalProductsSource } from './core/services/local-products.source';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // Fuente del catálogo. Para pasar a Supabase (vista catalogo_publico),
    // creá un SupabaseProductsSource que extienda ProductsSource y cambialo acá.
    // Ningún componente necesita tocarse.
    { provide: ProductsSource, useClass: LocalProductsSource },
  ],
};
