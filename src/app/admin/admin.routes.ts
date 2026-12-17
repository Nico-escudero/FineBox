import { Routes } from '@angular/router';
import { adminGuard, loginGuard } from '../core/auth/admin.guard';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./admin-root').then((m) => m.AdminRoot),
    children: [
      {
        path: 'login',
        canActivate: [loginGuard],
        title: 'Ingresar · Panel FineBox',
        loadComponent: () => import('./login/login').then((m) => m.Login),
      },
      {
        path: '',
        canActivate: [adminGuard],
        loadComponent: () => import('./shell/admin-shell').then((m) => m.AdminShell),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'resumen' },
          {
            path: 'resumen',
            title: 'Resumen · Panel FineBox',
            data: { titulo: 'Resumen', bajada: 'Cómo viene el stock y qué falta cargar.' },
            loadComponent: () => import('./resumen/resumen').then((m) => m.Resumen),
          },
          {
            path: 'stock',
            title: 'Stock · Panel FineBox',
            data: {
              titulo: 'Stock',
              bajada: 'Sumá, restá y ocultá productos. Se refleja en la web.',
            },
            loadComponent: () => import('./stock/stock').then((m) => m.Stock),
          },
          {
            path: 'precios',
            title: 'Precios · Panel FineBox',
            data: {
              titulo: 'Precios',
              bajada: 'Dólar, márgenes y costos. Las listas se calculan solas.',
            },
            loadComponent: () => import('./precios/precios').then((m) => m.PreciosPage),
          },
          {
            path: 'facturacion',
            title: 'Facturación · Panel FineBox',
            data: {
              titulo: 'Facturación',
              bajada: 'Armá la nota, imprimila o guardala en PDF. Si querés, descuenta el stock.',
            },
            loadComponent: () => import('./facturacion/facturacion').then((m) => m.Facturacion),
          },
          {
            path: 'cargar',
            title: 'Cargar producto · Panel FineBox',
            data: {
              titulo: 'Cargar producto',
              bajada: 'Completá los datos y fijate cómo queda en la web.',
            },
            loadComponent: () => import('./cargar/cargar').then((m) => m.Cargar),
          },
          {
            path: 'ajustes',
            title: 'Ajustes · Panel FineBox',
            data: {
              titulo: 'Ajustes',
              bajada: 'Categorías, campos de la ficha y carga de fichas en lote.',
            },
            loadComponent: () => import('./ajustes/ajustes').then((m) => m.Ajustes),
          },
        ],
      },
    ],
  },
];
