import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { mensajeError } from '../../core/supabase/supabase.service';
import { WhatsappService } from '../../core/services/whatsapp.service';
import { AdminStore, ProductoAdmin, nombreCompleto } from '../shared/admin-store.service';
import { normalizar } from '../shared/csv';
import { Icon } from '../shared/icon';
import {
  DocNota,
  MONEDAS,
  Moneda,
  TIPOS_VENTA,
  TipoVenta,
  dinero,
  importe,
  numeroNota,
  precioUnitario,
  sumar,
  tipoVentaLabel,
} from '../shared/notas';
import { calcularPrecios, formato } from '../shared/precios';
import { ToastService } from '../shared/toast.service';

interface Linea {
  key: number;
  productoId: string;
  cantidad: number;
}

interface NotaGuardada {
  id: string;
  numero: number;
  cliente: string | null;
  tipo_venta: string;
  moneda: string;
  dolar_blue_venta: number;
  total: number;
  descuenta_stock: boolean;
  created_at: string;
  nota_items: {
    orden: number;
    categoria: string;
    descripcion: string;
    cantidad: number;
    precio_unitario: number;
    importe: number;
  }[];
}

const PREFS = 'finebox.facturacion';
const FECHA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const FECHA_CORTA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: '2-digit' });
const FECHA_HORA = new Intl.DateTimeFormat('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const MAX_RESULTADOS = 8;

@Component({
  selector: 'ad-facturacion',
  imports: [Icon],
  templateUrl: './facturacion.html',
  styleUrl: './facturacion.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Facturacion {
  protected readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);
  protected readonly wa = inject(WhatsappService);

  protected readonly tipos = TIPOS_VENTA;
  protected readonly monedas = MONEDAS;
  protected readonly tipoLabel = tipoVentaLabel;
  protected readonly numero = numeroNota;
  protected readonly dinero = dinero;
  protected readonly fmt = formato;
  protected readonly fecha = (d: Date | string) => FECHA.format(new Date(d));
  protected readonly fechaCorta = (d: Date | string) => FECHA_CORTA.format(new Date(d));
  protected readonly fechaHora = (d: Date | string) => FECHA_HORA.format(new Date(d));

  private readonly buscador = viewChild<ElementRef<HTMLInputElement>>('buscador');

  // ── Borrador ──
  private readonly prefs = leerPrefs();
  protected readonly tipo = signal<TipoVenta>(this.prefs.tipo);
  protected readonly moneda = signal<Moneda>(this.prefs.moneda);
  protected readonly cliente = signal('');
  protected readonly descontar = signal(true);
  protected readonly lineas = signal<Linea[]>([]);
  private nextKey = 1;

  // ── Buscador de productos ──
  protected readonly busqueda = signal('');
  protected readonly activo = signal(0);
  protected readonly resultados = computed(() => {
    const q = normalizar(this.busqueda());
    if (!q) return [];
    const palabras = q.split(' ');
    return this.store
      .productos()
      .filter((p) => {
        const t = normalizar(`${nombreCompleto(p)} ${this.store.categoriaNombre(p.categoria_id)}`);
        return palabras.every((w) => t.includes(w));
      })
      .slice(0, MAX_RESULTADOS);
  });

  // ── Nota guardada que se está mirando (en lugar del borrador) ──
  protected readonly vista = signal<NotaGuardada | null>(null);
  protected readonly historial = signal<NotaGuardada[]>([]);
  protected readonly cargandoHistorial = signal(true);
  protected readonly guardando = signal(false);

  private readonly porId = computed(() => new Map(this.store.productos().map((p) => [p.id, p])));

  /** Renglones del borrador con precio e importe calculados. */
  protected readonly renglones = computed(() => {
    const cfg = this.store.config();
    const usadas = new Map<string, number>();
    return this.lineas().flatMap((l) => {
      const p = this.porId().get(l.productoId);
      if (!p) return [];
      const sinCosto = p.costo_usd === 0;
      const precio = sinCosto ? 0 : precioUnitario(calcularPrecios(p.costo_usd, p.pasador_pct, cfg, p.pasador_ars), this.tipo(), this.moneda());
      // El mismo producto puede ir en dos renglones: el stock alcanza para la suma.
      const acumulado = (usadas.get(p.id) ?? 0) + l.cantidad;
      usadas.set(p.id, acumulado);
      return [{ l, p, precio, importe: importe(precio, l.cantidad), sinCosto, faltaStock: acumulado > p.stock }];
    });
  });

  protected readonly total = computed(() => sumar(this.renglones().map((r) => r.importe)));
  protected readonly unidades = computed(() => this.lineas().reduce((t, l) => t + l.cantidad, 0));
  protected readonly conSinCosto = computed(() => this.renglones().filter((r) => r.sinCosto));
  protected readonly conFaltaStock = computed(() => (this.descontar() ? this.renglones().filter((r) => r.faltaStock) : []));
  protected readonly puedeGuardar = computed(
    () => this.renglones().length > 0 && !this.conSinCosto().length && !this.conFaltaStock().length && !this.guardando(),
  );

  /** Lo que muestra el documento de la derecha. */
  protected readonly doc = computed<DocNota>(() => {
    const v = this.vista();
    if (v) {
      return {
        numero: v.numero,
        fecha: new Date(v.created_at),
        cliente: v.cliente,
        tipo: v.tipo_venta as TipoVenta,
        moneda: v.moneda as Moneda,
        dolar: Number(v.dolar_blue_venta),
        total: Number(v.total),
        items: [...v.nota_items]
          .sort((a, b) => a.orden - b.orden)
          .map((i) => ({
            categoria: i.categoria,
            descripcion: i.descripcion,
            cantidad: i.cantidad,
            precio: Number(i.precio_unitario),
            importe: Number(i.importe),
          })),
      };
    }
    return {
      numero: null,
      fecha: new Date(),
      cliente: this.cliente().trim() || null,
      tipo: this.tipo(),
      moneda: this.moneda(),
      dolar: this.store.config().dolar_blue_venta,
      total: this.total(),
      items: this.renglones().map((r) => ({
        categoria: this.store.categoriaNombre(r.p.categoria_id),
        descripcion: nombreCompleto(r.p),
        cantidad: r.l.cantidad,
        precio: r.precio,
        importe: r.importe,
      })),
    };
  });

  constructor() {
    void this.store.load();
    void this.cargarHistorial();
  }

  protected nombre(p: ProductoAdmin): string {
    return nombreCompleto(p);
  }

  protected categoria(p: ProductoAdmin): string {
    return this.store.categoriaNombre(p.categoria_id);
  }

  protected precioDe(p: ProductoAdmin): number {
    return precioUnitario(calcularPrecios(p.costo_usd, p.pasador_pct, this.store.config(), p.pasador_ars), this.tipo(), this.moneda());
  }

  // ── Opciones ──
  protected setTipo(t: TipoVenta): void {
    this.tipo.set(t);
    guardarPrefs({ tipo: t, moneda: this.moneda() });
  }

  protected setMoneda(m: Moneda): void {
    this.moneda.set(m);
    guardarPrefs({ tipo: this.tipo(), moneda: m });
  }

  protected onCliente(e: Event): void {
    this.cliente.set((e.target as HTMLInputElement).value);
  }

  protected onDescontar(e: Event): void {
    this.descontar.set((e.target as HTMLInputElement).checked);
  }

  // ── Buscador ──
  protected onBuscar(e: Event): void {
    this.busqueda.set((e.target as HTMLInputElement).value);
    this.activo.set(0);
  }

  protected onTeclaBuscar(e: KeyboardEvent): void {
    const n = this.resultados().length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      this.activo.update((i) => (i + 1) % n);
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      this.activo.update((i) => (i - 1 + n) % n);
    } else if (e.key === 'Enter' && n) {
      e.preventDefault();
      this.agregar(this.resultados()[this.activo()]);
    } else if (e.key === 'Escape') {
      this.limpiarBusqueda();
    }
  }

  protected agregar(p: ProductoAdmin): void {
    const existente = this.lineas().find((l) => l.productoId === p.id);
    if (existente) {
      this.cambiarCantidad(existente, existente.cantidad + 1);
    } else {
      this.lineas.update((l) => [...l, { key: this.nextKey++, productoId: p.id, cantidad: 1 }]);
    }
    this.limpiarBusqueda();
    this.buscador()?.nativeElement.focus();
  }

  private limpiarBusqueda(): void {
    this.busqueda.set('');
    this.activo.set(0);
    const input = this.buscador()?.nativeElement;
    if (input) input.value = '';
  }

  // ── Renglones ──
  protected cambiarCantidad(l: Linea, cantidad: number): void {
    const n = Math.max(1, Math.min(9999, Math.round(cantidad) || 1));
    this.lineas.update((ls) => ls.map((x) => (x.key === l.key ? { ...x, cantidad: n } : x)));
  }

  protected onCantidad(l: Linea, e: Event): void {
    const input = e.target as HTMLInputElement;
    this.cambiarCantidad(l, Number(input.value));
    input.value = String(this.lineas().find((x) => x.key === l.key)?.cantidad ?? 1);
  }

  protected quitar(l: Linea): void {
    this.lineas.update((ls) => ls.filter((x) => x.key !== l.key));
  }

  protected vaciar(): void {
    this.lineas.set([]);
    this.cliente.set('');
  }

  // ── Guardar / ver / imprimir ──
  protected async guardar(): Promise<void> {
    if (!this.puedeGuardar()) return;
    this.guardando.set(true);
    try {
      const { data, error } = await this.store.db.rpc('crear_nota', {
        p_tipo_venta: this.tipo(),
        p_moneda: this.moneda(),
        p_items: this.lineas().map((l) => ({ producto_id: l.productoId, cantidad: l.cantidad })),
        p_descontar: this.descontar(),
        p_cliente: this.cliente().trim() || undefined,
      });
      if (error) throw error;
      const nota = await this.traerNota(data.id);
      if (nota) {
        this.historial.update((h) => [nota, ...h]);
        this.vista.set(nota);
      }
      this.lineas.set([]);
      this.cliente.set('');
      this.toast.ok(
        `Nota N° ${numeroNota(data.numero)} guardada${data.descuenta_stock ? ' y descontada del stock' : ''}.`,
      );
      if (data.descuenta_stock) await this.store.load(true);
    } catch (e) {
      this.toast.error(mensajeError(e, 'No se pudo guardar la nota.'));
    } finally {
      this.guardando.set(false);
    }
  }

  protected ver(n: NotaGuardada): void {
    this.vista.set(n);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected volverAlBorrador(): void {
    this.vista.set(null);
  }

  protected imprimir(): void {
    // Chrome y Edge usan el título de la página como nombre del PDF.
    const d = this.doc();
    const anterior = document.title;
    const quien = d.cliente ? ` - ${d.cliente}` : '';
    document.title = d.numero ? `Nota ${numeroNota(d.numero)}${quien} - FineBox` : `Nota${quien} - FineBox`;
    window.addEventListener('afterprint', () => (document.title = anterior), { once: true });
    window.print();
  }

  private async cargarHistorial(): Promise<void> {
    const { data, error } = await this.store.db
      .from('notas')
      .select(SELECT_NOTA)
      .order('created_at', { ascending: false })
      .limit(50);
    this.cargandoHistorial.set(false);
    if (error) {
      this.toast.error(mensajeError(error, 'No pudimos cargar las notas anteriores.'));
      return;
    }
    this.historial.set(data as unknown as NotaGuardada[]);
  }

  private async traerNota(id: string): Promise<NotaGuardada | null> {
    const { data } = await this.store.db.from('notas').select(SELECT_NOTA).eq('id', id).maybeSingle();
    return (data as unknown as NotaGuardada) ?? null;
  }
}

const SELECT_NOTA =
  'id, numero, cliente, tipo_venta, moneda, dolar_blue_venta, total, descuenta_stock, created_at, nota_items(orden, categoria, descripcion, cantidad, precio_unitario, importe)';

function leerPrefs(): { tipo: TipoVenta; moneda: Moneda } {
  try {
    const p = JSON.parse(localStorage.getItem(PREFS) ?? '{}');
    return {
      tipo: TIPOS_VENTA.some((t) => t.id === p.tipo) ? p.tipo : 'mayorista_ext',
      moneda: p.moneda === 'ARS' ? 'ARS' : 'USD',
    };
  } catch {
    return { tipo: 'mayorista_ext', moneda: 'USD' };
  }
}

function guardarPrefs(p: { tipo: TipoVenta; moneda: Moneda }): void {
  localStorage.setItem(PREFS, JSON.stringify(p));
}
