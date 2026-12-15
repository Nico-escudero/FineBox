import { ViewportScroller } from '@angular/common';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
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
    // Los links a secciones (#catalogo, #plan-canje…) los resuelve el router y
    // no respeta el scroll-padding del CSS: sin este margen, el título quedaba
    // tapado por el header fijo. Se mide en cada salto (mobile y desktop difieren).
    provideAppInitializer(() => {
      inject(ViewportScroller).setOffset(() => {
        const hdr = document.querySelector('.hdr');
        return [0, hdr ? Math.round(hdr.getBoundingClientRect().height) : 76];
      });
    }),
    // Fuente del catálogo: vista catalogo_publico de Supabase (cliente anon).
    // LocalProductsSource (JSON local) queda disponible para desarrollo sin red.
    { provide: ProductsSource, useClass: SupabaseProductsSource },
  ],
};
