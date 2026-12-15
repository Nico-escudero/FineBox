import { Injectable, inject } from '@angular/core';
import { AdminStore, nombreCompleto } from './admin-store.service';
import { armarCsv, descargarCsv } from './csv';
import { calcularPrecios } from './precios';
import { ToastService } from './toast.service';

/** "Exportar a Sheets": CSV con las columnas de la hoja LISTA DE PRECIOS. */
@Injectable({ providedIn: 'root' })
export class ExportarService {
  private readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);

  async exportar(): Promise<void> {
    await this.store.load();
    const cfg = this.store.config();
    const filas: (string | number | null)[][] = [
      [
        'Producto',
        'Categoría',
        'Stock',
        'Precio de compra (USD)',
        'Pasador %',
        'Pasador fijo ($)',
        'Precio con pasador (USD)',
        'Mayorista ext. (USD)',
        'Mayorista (USD)',
        'Minorista (USD)',
        'Mayorista ext. ($)',
        'Mayorista ($)',
        'Minorista ($)',
      ],
    ];
    const productos = [...this.store.productos()].sort(
      (a, b) =>
        (this.store.categoriaPorId().get(a.categoria_id)?.orden ?? 0) -
          (this.store.categoriaPorId().get(b.categoria_id)?.orden ?? 0) ||
        nombreCompleto(a).localeCompare(nombreCompleto(b), 'es'),
    );
    for (const p of productos) {
      const pr = calcularPrecios(p.costo_usd, p.pasador_pct, cfg, p.pasador_ars);
      const sinCosto = p.costo_usd === 0;
      filas.push([
        nombreCompleto(p),
        this.store.categoriaNombre(p.categoria_id),
        p.stock,
        p.costo_usd,
        p.pasador_pct,
        p.pasador_ars,
        sinCosto ? null : pr.base_usd,
        sinCosto ? null : pr.mayorista_ext_usd,
        sinCosto ? null : pr.mayorista_usd,
        sinCosto ? null : pr.minorista_usd,
        sinCosto ? null : pr.mayorista_ext_ars,
        sinCosto ? null : pr.mayorista_ars,
        sinCosto ? null : pr.minorista_ars,
      ]);
    }
    const fecha = new Date().toISOString().slice(0, 10);
    descargarCsv(`finebox-lista-de-precios-${fecha}.csv`, armarCsv(filas));
    this.toast.ok(`Listo: ${productos.length} productos exportados`);
  }
}
