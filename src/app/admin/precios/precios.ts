import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { AdminStore, Pasador, ProductoAdmin, nombreCompleto, nombrePasador } from '../shared/admin-store.service';
import { normalizar, parsearNumero } from '../shared/csv';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icon';
import { Paginador, paginar } from '../shared/paginador';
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
  imports: [Icon, Paginador],
  templateUrl: './precios.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreciosPage {
  protected readonly store = inject(AdminStore);
  private readonly confirm = inject(ConfirmService);
  protected readonly fmt = formato;
  protected readonly nombre = nombreCompleto;

  protected readonly campos: CampoCfg[] = [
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
  /** Gestor del catálogo de pasadores. */
  protected readonly gestorAbierto = signal(false);
  protected readonly nuevoTipo = signal<Pasador['tipo']>('pct');
  protected readonly nuevoValor = signal('');
  protected readonly nuevoError = signal<string | null>(null);
  protected readonly creando = signal(false);
  protected readonly pagina = signal(1);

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

  protected readonly filtrados = computed(() => {
    const q = normalizar(this.query());
    return this.store.productos().filter((p) => !q || normalizar(`${p.marca ?? ''} ${p.nombre}`).includes(q));
  });

  /** Solo la página visible: se calcula lo que se muestra. */
  protected readonly filas = computed(() => {
    const cfg = this.cfgVigente();
    return paginar(this.filtrados(), this.pagina()).map((p) => {
      const costo = this.costoVivo(p);
      return {
        p,
        costo,
        falta: costo === 0,
        pr: calcularPrecios(costo, p.pasador_pct, cfg, p.pasador_ars),
        pasador: this.clavePasador(p),
        pasadorSuelto: this.pasadorSuelto(p),
      };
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
    const { data } = await this.store.db.from('lista_precios').select('producto_id, costo_usd, pasador_pct, pasador_ars');
    if (!data) return;
    const porId = new Map(data.map((r) => [r.producto_id, r]));
    this.store.productos.update((l) =>
      l.map((p) => {
        const r = porId.get(p.id);
        return r
          ? {
              ...p,
              costo_usd: Number(r.costo_usd ?? 0),
              pasador_pct: Number(r.pasador_pct ?? 15),
              pasador_ars: Number(r.pasador_ars ?? 0),
            }
          : p;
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

  // ── Pasador por producto ──
  /** Clave del <select>: "pct:15" o "ars:3000". */
  protected clave(x: { tipo: Pasador['tipo']; valor: number }): string {
    return `${x.tipo}:${x.valor}`;
  }

  private clavePasador(p: ProductoAdmin): string {
    return p.pasador_ars > 0 ? this.clave({ tipo: 'ars', valor: p.pasador_ars }) : this.clave({ tipo: 'pct', valor: p.pasador_pct });
  }

  /** Si el producto usa un pasador que no está en el catálogo, se muestra igual como opción. */
  private pasadorSuelto(p: ProductoAdmin): { clave: string; nombre: string } | null {
    const clave = this.clavePasador(p);
    if (this.store.pasadores().some((x) => this.clave(x) === clave)) return null;
    const actual = p.pasador_ars > 0 ? { tipo: 'ars' as const, valor: p.pasador_ars } : { tipo: 'pct' as const, valor: p.pasador_pct };
    return { clave, nombre: nombrePasador(actual) };
  }

  protected onPasador(p: ProductoAdmin, e: Event): void {
    const [tipo, valor] = (e.target as HTMLSelectElement).value.split(':');
    const n = Number(valor);
    void this.store.setPasador(p.id, tipo === 'ars' ? { pct: 0, ars: n } : { pct: n, ars: 0 });
  }

  // ── Catálogo de pasadores ──
  protected readonly nombrePasador = nombrePasador;

  protected onNuevoValor(e: Event): void {
    this.nuevoValor.set((e.target as HTMLInputElement).value);
    this.nuevoError.set(null);
  }

  protected onNuevoTipo(e: Event): void {
    this.nuevoTipo.set((e.target as HTMLSelectElement).value as Pasador['tipo']);
  }

  protected async agregarPasador(e: Event): Promise<void> {
    e.preventDefault();
    const n = parsearNumero(this.nuevoValor());
    const max = this.nuevoTipo() === 'pct' ? 999 : 9_999_999;
    if (n === null || n <= 0 || n > max) {
      this.nuevoError.set('Poné un número mayor a 0');
      return;
    }
    this.creando.set(true);
    const ok = await this.store.crearPasador(this.nuevoTipo(), Math.round(n * 100) / 100);
    this.creando.set(false);
    if (ok) this.nuevoValor.set('');
  }

  protected async quitarPasador(x: Pasador): Promise<void> {
    const ok = await this.confirm.pedir({
      titulo: `¿Sacar el pasador ${x.nombre}?`,
      texto: 'Sale de la lista. Los productos que ya lo usan no cambian.',
      aceptar: 'Sí, sacar',
    });
    if (!ok) return;
    await this.store.eliminarPasador(x.id);
  }

  protected precio(usd: number, ars: number): string {
    return this.moneda() === 'usd' ? this.fmt.usd(usd) : this.fmt.ars(ars);
  }

  protected onQuery(e: Event): void {
    this.query.set((e.target as HTMLInputElement).value);
    this.pagina.set(1);
  }
}
