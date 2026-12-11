import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import { routes } from './app.routes';
import { ProductsSource } from './core/services/products-source';
import { SupabaseProductsSource } from './core/services/supabase-products.source';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'top' }),
    ),
    // Fuente del catálogo: vista catalogo_publico de Supabase (cliente anon).
    // LocalProductsSource (JSON local) queda disponible para desarrollo sin red.
    { provide: ProductsSource, useClass: SupabaseProductsSource },
  ],
};
