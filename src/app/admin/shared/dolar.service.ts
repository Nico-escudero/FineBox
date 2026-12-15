import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { AdminStore } from './admin-store.service';

/** Las tres cotizaciones que la clienta miraba en la hoja COTIZACION. */
export type Casa = 'blue' | 'oficial' | 'cripto';

export interface Cotizacion {
  casa: Casa;
  nombre: string;
  compra: number;
  venta: number;
  fecha: Date;
}

const API = 'https://dolarapi.com/v1/dolares';
const CADA_MS = 5 * 60 * 1000;
/** Al volver a la pestaña, se reconsulta si el dato tiene más de esto. */
const VIEJO_MS = 2 * 60 * 1000;

export const CASAS: { id: Casa; label: string }[] = [
  { id: 'blue', label: 'Blue' },
  { id: 'oficial', label: 'Oficial' },
  { id: 'cripto', label: 'Cripto' },
];

/**
 * Cotizaciones de DolarApi (dolarapi.com, gratis y sin clave).
 * El blue venta es el dólar de los precios: si cambia, se guarda en
 * configuracion_precios para que la lista, las notas y la base lo usen.
 */
@Injectable({ providedIn: 'root' })
export class DolarService {
  private readonly store = inject(AdminStore);

  readonly cotizaciones = signal<Partial<Record<Casa, Cotizacion>>>({});
  readonly cargando = signal(false);
  readonly error = signal(false);
  readonly consultado = signal<Date | null>(null);
  readonly blue = computed(() => this.cotizaciones().blue ?? null);

  private iniciado = false;

  /** Arranca la consulta periódica. Se llama una vez desde el shell del panel. */
  iniciar(destroyRef: DestroyRef): void {
    if (this.iniciado) return;
    this.iniciado = true;
    void this.actualizar();
    const timer = setInterval(() => void this.actualizar(), CADA_MS);
    const alVolver = () => {
      const ultima = this.consultado()?.getTime() ?? 0;
      if (document.visibilityState === 'visible' && Date.now() - ultima > VIEJO_MS) void this.actualizar();
    };
    document.addEventListener('visibilitychange', alVolver);
    destroyRef.onDestroy(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', alVolver);
      this.iniciado = false;
    });
  }

  async actualizar(): Promise<void> {
    if (this.cargando()) return;
    this.cargando.set(true);
    try {
      const res = await fetch(API, { cache: 'no-store' });
      if (!res.ok) throw new Error(`DolarApi ${res.status}`);
      const lista = (await res.json()) as { casa: string; nombre: string; compra: number; venta: number; fechaActualizacion: string }[];
      const out: Partial<Record<Casa, Cotizacion>> = {};
      for (const c of lista) {
        if (CASAS.some((x) => x.id === c.casa) && c.venta > 0) {
          out[c.casa as Casa] = {
            casa: c.casa as Casa,
            nombre: c.nombre,
            compra: Number(c.compra),
            venta: Number(c.venta),
            fecha: new Date(c.fechaActualizacion),
          };
        }
      }
      if (!out.blue) throw new Error('DolarApi no trajo el blue');
      this.cotizaciones.set(out);
      this.consultado.set(new Date());
      this.error.set(false);
      await this.sincronizarPrecios(out.blue.venta);
    } catch (e) {
      console.warn('No se pudo consultar DolarApi', e);
      this.error.set(true);
    } finally {
      this.cargando.set(false);
    }
  }

  private async sincronizarPrecios(venta: number): Promise<void> {
    await this.store.load();
    if (this.store.error()) return;
    if (this.store.config().dolar_blue_venta !== venta) await this.store.actualizarDolar(venta);
  }
}
