import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { AdminStore, ProductoAdmin, nombreCompleto } from '../shared/admin-store.service';
import { normalizar, parsearNumero } from '../shared/csv';
import { Icon } from '../shared/icon';
import { ConfigPrecios, calcularPrecios, formato } from '../shared/precios';

type Campo = keyof ConfigPrecios;
type Moneda = 'usd' | 'ars';

interface CampoCfg {
  key: Campo;
  label: string;
  pre?: string;
  suf?: string;
}

const DEBOUNCE_MS = 600;

@Component({
  selector: 'ad-precios',
  imports: [Icon],
  templateUrl: './precios.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreciosPage {
  protected readonly store = inject(AdminStore);
  protected readonly fmt = formato;
  protected readonly nombre = nombreCompleto;

  protected readonly campos: CampoCfg[] = [
    { key: 'dolar_blue_venta', label: 'Dólar blue (venta)', pre: '$' },
    { key: 'pasador_pct', label: 'Pasador', suf: '%' },
    { key: 'margen_mayorista_ext_pct', label: 'Mayorista ext.', suf: '%' },
    { key: 'margen_mayorista_pct', label: 'Mayorista', suf: '%' },
    { key: 'margen_minorista_pct', label: 'Minorista', suf: '%' },
  ];

  /** Lo que está escrito en cada campo (puede ser inválido mientras se tipea). */
  protected readonly borrador = signal<Record<Campo, string>>({} as Record<Campo, string>);
  protected readonly errores = signal<Partial<Record<Campo, string>>>({});
  protected readonly moneda = signal<Moneda>('usd');
  protected readonly query = signal('');
  /** Costos en edición (texto), por producto. */
  protected readonly costoBorrador = signal<Record<string, string>>({});
  protected readonly costoError = signal<Record<string, boolean>>({});

  private timers = new Map<Campo, ReturnType<typeof setTimeout>>();

  /** Configuración que se usa para calcular: la guardada + lo válido que se está escribiendo. */
  protected readonly cfgVigente = computed<ConfigPrecios>(() => {
    const base = { ...this.store.config() };
    const b = this.borrador();
    for (const c of this.campos) {
      const n = parsearNumero(b[c.key]);
      if (b[c.key] !== undefined && n !== null && n >= 0) base[c.key] = n;
    }
    return base;
  });

  protected readonly filas = computed(() => {
    const cfg = this.cfgVigente();
    const q = normalizar(this.query());
    const pasadorEscrito = parsearNumero(this.borrador().pasador_pct);
    return this.store
      .productos()
      .filter((p) => !q || normalizar(`${p.marca ?? ''} ${p.nombre}`).includes(q))
      .map((p) => {
        // Mientras se escribe el pasador global, la vista previa lo aplica a todos.
        const pasador = pasadorEscrito !== null && pasadorEscrito >= 0 ? pasadorEscrito : p.pasador_pct;
        const costo = this.costoVivo(p);
        return { p, costo, falta: costo === 0, pr: calcularPrecios(costo, pasador, cfg) };
      });
  });

  protected readonly faltan = computed(() => this.store.productos().filter((p) => p.costo_usd === 0).length);

  constructor() {
    // Al entrar, se toman costos y pasadores frescos desde la vista lista_precios.
    void this.sincronizar();
    // Cuando llega la configuración guardada, se completa el borrador.
    effect(() => {
      const cfg = this.store.config();
      untracked(() => {
        const b = { ...this.borrador() };
        for (const c of this.campos) if (!this.timers.has(c.key)) b[c.key] = this.texto(cfg[c.key]);
        this.borrador.set(b);
      });
    });
    inject(DestroyRef).onDestroy(() => {
      // Si quedó algo pendiente, se guarda al salir.
      for (const [campo, t] of this.timers) {
        clearTimeout(t);
        void this.guardarCampo(campo);
      }
    });
  }

  private async sincronizar(): Promise<void> {
    await this.store.load();
    const { data } = await this.store.db.from('lista_precios').select('producto_id, costo_usd, pasador_pct');
    if (!data) return;
    const porId = new Map(data.map((r) => [r.producto_id, r]));
    this.store.productos.update((l) =>
      l.map((p) => {
        const r = porId.get(p.id);
        return r ? { ...p, costo_usd: Number(r.costo_usd ?? 0), pasador_pct: Number(r.pasador_pct ?? 15) } : p;
      }),
    );
  }

  private texto(n: number): string {
    return String(n).replace('.', ',');
  }

  // ── Configuración ──
  protected onCampo(campo: Campo, e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.borrador.update((b) => ({ ...b, [campo]: v }));
    const n = parsearNumero(v);
    this.errores.update((er) => ({ ...er, [campo]: n === null || n < 0 ? 'Poné un número ≥ 0' : undefined }));
    clearTimeout(this.timers.get(campo));
    this.timers.set(
      campo,
      setTimeout(() => void this.guardarCampo(campo), DEBOUNCE_MS),
    );
  }

  protected onBlurCampo(campo: Campo): void {
    if (!this.timers.has(campo)) return;
    clearTimeout(this.timers.get(campo));
    void this.guardarCampo(campo);
  }

  private async guardarCampo(campo: Campo): Promise<void> {
    this.timers.delete(campo);
    const n = parsearNumero(this.borrador()[campo]);
    if (n === null || n < 0) return;
    const redondeado = Math.round(n * 100) / 100;
    if (redondeado === this.store.config()[campo]) return;
    const ok = await this.store.saveConfig({ [campo]: redondeado });
    if (!ok) this.borrador.update((b) => ({ ...b, [campo]: this.texto(this.store.config()[campo]) }));
  }

  // ── Costos ──
  private costoVivo(p: ProductoAdmin): number {
    const t = this.costoBorrador()[p.id];
    if (t === undefined) return p.costo_usd;
    const n = parsearNumero(t);
    return n !== null && n >= 0 ? n : p.costo_usd;
  }

  protected valorCosto(p: ProductoAdmin): string {
    return this.costoBorrador()[p.id] ?? (p.costo_usd ? this.fmt.usdCorto(p.costo_usd) : '');
  }

  protected onCosto(p: ProductoAdmin, e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.costoBorrador.update((b) => ({ ...b, [p.id]: v }));
    const n = parsearNumero(v);
    this.costoError.update((er) => ({ ...er, [p.id]: v.trim() !== '' && (n === null || n < 0) }));
  }

  protected async guardarCosto(p: ProductoAdmin): Promise<void> {
    const t = this.costoBorrador()[p.id];
    if (t === undefined) return;
    const n = t.trim() === '' ? 0 : parsearNumero(t);
    if (n === null || n < 0) return;
    const redondeado = Math.round(n * 100) / 100;
    if (redondeado !== p.costo_usd) await this.store.setCosto(p.id, redondeado);
    this.costoBorrador.update((b) => {
      const { [p.id]: _, ...resto } = b;
      return resto;
    });
  }

  protected onCostoKey(p: ProductoAdmin, e: KeyboardEvent): void {
    if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
    if (e.key === 'Escape') {
      this.costoBorrador.update((b) => {
        const { [p.id]: _, ...resto } = b;
        return resto;
      });
      this.costoError.update((er) => ({ ...er, [p.id]: false }));
      (e.target as HTMLInputElement).blur();
    }
  }

  protected precio(usd: number, ars: number): string {
    return this.moneda() === 'usd' ? this.fmt.usd(usd) : this.fmt.ars(ars);
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
  }
}
