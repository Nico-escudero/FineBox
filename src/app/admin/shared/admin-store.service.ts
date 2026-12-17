import { Injectable, computed, inject, signal } from '@angular/core';
import { SupabaseService, mensajeError } from '../../core/supabase/supabase.service';
import { SLUGS_PERFUME } from '../../core/models/product.model';
import { Json, Tables } from '../../core/supabase.types';
import { ConfigPrecios } from './precios';
import { ToastService } from './toast.service';

export type Categoria = Tables<'categorias'>;

/** Campo de la ficha técnica de una categoría (se edita en Ajustes). */
export interface CampoFicha {
  /** Clave en productos.ficha_tecnica. No cambia aunque se renombre la etiqueta. */
  key: string;
  label: string;
  placeholder: string;
}

/** Lee categorias.campos sin confiar en la forma del JSON. */
export function camposDe(c: Pick<Categoria, 'campos'> | undefined | null): CampoFicha[] {
  const raw = c?.campos;
  if (!Array.isArray(raw)) return [];
  const out: CampoFicha[] = [];
  for (const x of raw) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) continue;
    const { key, label, placeholder } = x as Record<string, unknown>;
    if (typeof key !== 'string' || !key || typeof label !== 'string' || !label) continue;
    out.push({ key, label, placeholder: typeof placeholder === 'string' ? placeholder : '' });
  }
  return out;
}

/** Clave de ficha a partir de la etiqueta: "Color del marco" → "color_marco"... sin repetir. */
export function claveCampo(label: string, usadas: Iterable<string>): string {
  const set = new Set(usadas);
  const base = slugDe(label).replace(/-/g, '_') || 'campo';
  let k = base;
  for (let i = 2; set.has(k); i++) k = `${base}_${i}`;
  return k;
}

/** Pasador del catálogo: % sobre el costo o monto fijo en pesos por unidad. */
export interface Pasador {
  id: number;
  nombre: string;
  tipo: 'pct' | 'ars';
  valor: number;
}

/** Pasador aplicado a un producto. Uno de los dos va en 0. */
export interface PasadorProducto {
  pct: number;
  ars: number;
}

export function nombrePasador(p: { tipo: 'pct' | 'ars'; valor: number }): string {
  const n = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 }).format(p.valor);
  return p.tipo === 'pct' ? `${n} %` : `$${n} fijo`;
}
export type Motivo = 'venta' | 'reposicion' | 'ajuste' | 'carga_inicial';

export interface FotoAdmin {
  id: string;
  path: string;
  orden: number;
  alt: string | null;
}

export interface ProductoAdmin {
  id: string;
  categoria_id: number;
  marca: string | null;
  nombre: string;
  genero: string | null;
  tipo: string | null;
  presentacion: string | null;
  descripcion: string | null;
  ficha_tecnica: Record<string, string>;
  stock: number;
  visible_en_web: boolean;
  destacado: boolean;
  costo_usd: number;
  pasador_pct: number;
  pasador_ars: number;
  fotos: FotoAdmin[];
}

/** Campos editables de un producto (tabla productos). */
export interface DatosProducto {
  categoria_id: number;
  marca: string | null;
  nombre: string;
  genero: string | null;
  tipo: string | null;
  presentacion: string | null;
  descripcion: string | null;
  ficha_tecnica: Record<string, string>;
  visible_en_web: boolean;
}

export type EstadoStock = 'ok' | 'low' | 'out';

export function estadoStock(stock: number): EstadoStock {
  if (stock > 2) return 'ok';
  if (stock > 0) return 'low';
  return 'out';
}

export const ESTADO_LABEL: Record<EstadoStock, string> = {
  ok: 'Disponible',
  low: 'Últimas unidades',
  out: 'Sin stock',
};

export function nombreCompleto(p: { marca: string | null; nombre: string }): string {
  return p.marca ? `${p.marca} ${p.nombre}` : p.nombre;
}

const SELECT_PRODUCTO =
  'id, categoria_id, marca, nombre, genero, tipo, presentacion, descripcion, ficha_tecnica, stock, visible_en_web, destacado, producto_costos(costo_usd, pasador_pct, pasador_ars), producto_fotos(id, path, orden, alt)';

type FilaProducto = {
  id: string;
  categoria_id: number;
  marca: string | null;
  nombre: string;
  genero: string | null;
  tipo: string | null;
  presentacion: string | null;
  descripcion: string | null;
  ficha_tecnica: Json;
  stock: number;
  visible_en_web: boolean;
  destacado: boolean;
  producto_costos: { costo_usd: number; pasador_pct: number; pasador_ars: number } | null;
  producto_fotos: FotoAdmin[];
};

function mapProducto(r: FilaProducto): ProductoAdmin {
  const ficha: Record<string, string> = {};
  if (r.ficha_tecnica && typeof r.ficha_tecnica === 'object' && !Array.isArray(r.ficha_tecnica)) {
    for (const [k, v] of Object.entries(r.ficha_tecnica)) if (typeof v === 'string') ficha[k] = v;
  }
  return {
    id: r.id,
    categoria_id: r.categoria_id,
    marca: r.marca,
    nombre: r.nombre,
    genero: r.genero,
    tipo: r.tipo,
    presentacion: r.presentacion,
    descripcion: r.descripcion,
    ficha_tecnica: ficha,
    stock: r.stock,
    visible_en_web: r.visible_en_web,
    destacado: r.destacado,
    costo_usd: Number(r.producto_costos?.costo_usd ?? 0),
    pasador_pct: Number(r.producto_costos?.pasador_pct ?? 15),
    pasador_ars: Number(r.producto_costos?.pasador_ars ?? 0),
    fotos: [...(r.producto_fotos ?? [])].sort((a, b) => a.orden - b.orden),
  };
}

function ordenarPasadores(l: Pasador[]): Pasador[] {
  // Primero los porcentajes (de mayor a menor), después los montos fijos.
  return l.sort((a, b) => (a.tipo === b.tipo ? b.valor - a.valor : a.tipo === 'pct' ? -1 : 1));
}

function ordenar(l: ProductoAdmin[]): ProductoAdmin[] {
  return l.sort((a, b) => nombreCompleto(a).localeCompare(nombreCompleto(b), 'es'));
}

const CONFIG_DEFAULT: ConfigPrecios = {
  dolar_blue_venta: 1670,
  pasador_pct: 15,
  margen_mayorista_ext_pct: 10,
  margen_mayorista_pct: 25,
  margen_minorista_pct: 50,
};

/**
 * Estado del panel en signals: categorías, productos (con costo y fotos) y
 * configuración de precios. Todas las escrituras pasan por acá.
 */
@Injectable({ providedIn: 'root' })
export class AdminStore {
  private readonly sb = inject(SupabaseService);
  private readonly toast = inject(ToastService);

  readonly categorias = signal<Categoria[]>([]);
  readonly productos = signal<ProductoAdmin[]>([]);
  readonly config = signal<ConfigPrecios>(CONFIG_DEFAULT);
  readonly pasadores = signal<Pasador[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);
  private loaded = false;

  readonly categoriaPorId = computed(() => new Map(this.categorias().map((c) => [c.id, c])));
  readonly sinStock = computed(() => this.productos().filter((p) => p.stock === 0));

  /**
   * Lo que le falta completar a cada producto (solo los que tienen algo):
   * marca, descripción, costo, género y presentación en perfumes, y los
   * campos de la ficha de su categoría. La foto no cuenta: se ve en la lista.
   */
  readonly faltantes = computed(() => {
    const m = new Map<string, string[]>();
    for (const p of this.productos()) {
      const cat = this.categoriaPorId().get(p.categoria_id);
      const slug = cat?.slug ?? '';
      const perfume = SLUGS_PERFUME.includes(slug);
      const f: string[] = [];
      if (!p.marca?.trim()) f.push('Marca');
      if (!p.costo_usd) f.push('Costo');
      if (perfume && !p.genero) f.push('Género');
      for (const c of camposDe(cat)) if (!p.ficha_tecnica[c.key]?.trim()) f.push(c.label);
      if ((perfume || slug === 'vs') && !p.presentacion?.trim()) f.push('Presentación');
      if (!p.descripcion?.trim()) f.push('Descripción');
      if (f.length) m.set(p.id, f);
    }
    return m;
  });
  readonly sinCosto = computed(() => this.productos().filter((p) => p.costo_usd === 0));
  /** Productos que el sitio no muestra, con el motivo. */
  readonly fueraDeLaWeb = computed(() =>
    this.productos()
      .map((p) => ({ p, motivo: this.motivoOculto(p) }))
      .filter((x): x is { p: ProductoAdmin; motivo: string } => x.motivo !== null),
  );

  get db() {
    return this.sb.client;
  }

  fotoUrl(path: string): string {
    return this.sb.fotoUrl(path);
  }

  categoriaNombre(id: number): string {
    return this.categoriaPorId().get(id)?.nombre ?? '—';
  }

  /**
   * Por qué un producto no se ve en la web (null si se ve). Mismos criterios
   * que la vista catalogo_publico.
   */
  motivoOculto(p: ProductoAdmin): string | null {
    if (!p.visible_en_web) return 'Oculto';
    const c = this.categoriaPorId().get(p.categoria_id);
    if (!c) return 'Sin categoría';
    if (!c.visible_en_web) return 'Categoría oculta';
    return null;
  }

  camposCategoria(id: number | null | undefined): CampoFicha[] {
    return id ? camposDe(this.categoriaPorId().get(id)) : [];
  }

  /** Guarda la lista de campos de la ficha de una categoría. */
  async guardarCampos(id: number, campos: CampoFicha[]): Promise<boolean> {
    const antes = this.categorias().find((c) => c.id === id);
    if (!antes) return false;
    const limpios = campos
      .map((c) => ({ key: c.key, label: c.label.trim(), placeholder: c.placeholder.trim() }))
      .filter((c) => c.label);
    this.patchCategoria(id, { campos: limpios as unknown as Json });
    const { error } = await this.db
      .from('categorias')
      .update({ campos: limpios as unknown as Json })
      .eq('id', id);
    if (error) {
      this.patchCategoria(id, { campos: antes.campos });
      this.toast.error(mensajeError(error, 'No se pudieron guardar los campos.'));
      return false;
    }
    this.toast.ok(`Campos de “${antes.nombre}” guardados`);
    return true;
  }

  categoriaSlug(id: number): string {
    return this.categoriaPorId().get(id)?.slug ?? '';
  }

  async load(force = false): Promise<void> {
    if (this.loaded && !force) return;
    this.loading.set(true);
    this.error.set(null);
    try {
      const [cats, prods, cfg] = await Promise.all([
        this.db.from('categorias').select('*').order('orden'),
        this.db.from('productos').select(SELECT_PRODUCTO).order('nombre'),
        this.db.from('configuracion_precios').select('*').maybeSingle(),
      ]);
      if (cats.error) throw cats.error;
      if (prods.error) throw prods.error;
      if (cfg.error) throw cfg.error;
      this.categorias.set(cats.data);
      this.productos.set(ordenar((prods.data as unknown as FilaProducto[]).map(mapProducto)));
      if (cfg.data) {
        this.config.set({
          dolar_blue_venta: Number(cfg.data.dolar_blue_venta),
          pasador_pct: Number(cfg.data.pasador_pct),
          margen_mayorista_ext_pct: Number(cfg.data.margen_mayorista_ext_pct),
          margen_mayorista_pct: Number(cfg.data.margen_mayorista_pct),
          margen_minorista_pct: Number(cfg.data.margen_minorista_pct),
        });
      }
      this.loaded = true;
      void this.cargarPasadores();
    } catch (e) {
      console.error(e);
      this.error.set(mensajeError(e, 'No pudimos cargar los datos del panel.'));
    } finally {
      this.loading.set(false);
    }
  }

  async recargarProducto(id: string): Promise<ProductoAdmin | null> {
    const { data, error } = await this.db.from('productos').select(SELECT_PRODUCTO).eq('id', id).maybeSingle();
    if (error || !data) return null;
    const p = mapProducto(data as unknown as FilaProducto);
    this.productos.update((l) => {
      const i = l.findIndex((x) => x.id === id);
      if (i === -1) return ordenar([...l, p]);
      const copia = [...l];
      copia[i] = p;
      return copia;
    });
    return p;
  }

  private patch(id: string, cambios: Partial<ProductoAdmin>): void {
    this.productos.update((l) => l.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
  }

  // ── Stock ──────────────────────────────────────────────────

  /**
   * Inserta un movimiento (el trigger actualiza productos.stock).
   * Optimista: si falla, revierte y avisa.
   */
  async moverStock(id: string, cantidad: number, motivo: Motivo, nota?: string | null): Promise<boolean> {
    const p = this.productos().find((x) => x.id === id);
    if (!p || cantidad === 0) return false;
    const antes = p.stock;
    if (antes + cantidad < 0) {
      this.toast.error(`No alcanza el stock de “${p.nombre}”: hay ${antes}.`);
      return false;
    }
    this.patch(id, { stock: antes + cantidad });
    const { error } = await this.db
      .from('movimientos_stock')
      .insert({ producto_id: id, cantidad, motivo, nota: nota?.trim() || null });
    if (error) {
      this.patch(id, { stock: antes });
      this.toast.error(mensajeError(error, 'No se pudo guardar el stock.'));
      return false;
    }
    return true;
  }

  async setVisible(id: string, visible: boolean): Promise<void> {
    const p = this.productos().find((x) => x.id === id);
    if (!p) return;
    this.patch(id, { visible_en_web: visible });
    const { error } = await this.db.from('productos').update({ visible_en_web: visible }).eq('id', id);
    if (error) {
      this.patch(id, { visible_en_web: !visible });
      this.toast.error(mensajeError(error, 'No se pudo cambiar la visibilidad.'));
    } else {
      this.toast.ok(visible ? `“${p.nombre}” ya se ve en la web` : `“${p.nombre}” quedó oculto en la web`);
    }
  }

  // ── Categorías ─────────────────────────────────────────────

  /** Productos cargados por categoría (para no borrar una que está en uso). */
  readonly productosPorCategoria = computed(() => {
    const m = new Map<number, number>();
    for (const p of this.productos()) m.set(p.categoria_id, (m.get(p.categoria_id) ?? 0) + 1);
    return m;
  });

  async crearCategoria(nombre: string, visible: boolean): Promise<boolean> {
    const n = nombre.trim();
    if (!n) return false;
    const cats = this.categorias();
    if (cats.some((c) => normalizarNombre(c.nombre) === normalizarNombre(n))) {
      this.toast.error(`Ya existe la categoría “${n}”.`);
      return false;
    }
    const slugs = new Set(cats.map((c) => c.slug));
    const base = slugDe(n) || 'categoria';
    let slug = base;
    for (let i = 2; slugs.has(slug); i++) slug = `${base}-${i}`;
    const orden = cats.reduce((m, c) => Math.max(m, c.orden), 0) + 1;

    const { data, error } = await this.db
      .from('categorias')
      .insert({ slug, nombre: n, orden, visible_en_web: visible })
      .select('*')
      .single();
    if (error || !data) {
      this.toast.error(mensajeError(error, 'No se pudo crear la categoría.'));
      return false;
    }
    this.categorias.update((l) => [...l, data]);
    this.toast.ok(`Categoría “${n}” creada`);
    return true;
  }

  async actualizarCategoria(
    id: number,
    cambios: Partial<Pick<Categoria, 'nombre' | 'visible_en_web'>>,
  ): Promise<boolean> {
    const antes = this.categorias().find((c) => c.id === id);
    if (!antes) return false;
    if (cambios.nombre !== undefined) {
      cambios.nombre = cambios.nombre.trim();
      if (!cambios.nombre || cambios.nombre === antes.nombre) return false;
      if (this.categorias().some((c) => c.id !== id && normalizarNombre(c.nombre) === normalizarNombre(cambios.nombre!))) {
        this.toast.error(`Ya existe la categoría “${cambios.nombre}”.`);
        return false;
      }
    }
    this.patchCategoria(id, cambios);
    const { error } = await this.db.from('categorias').update(cambios).eq('id', id);
    if (error) {
      this.patchCategoria(id, antes);
      this.toast.error(mensajeError(error, 'No se pudo guardar la categoría.'));
      return false;
    }
    if (cambios.visible_en_web !== undefined) {
      this.toast.ok(
        cambios.visible_en_web ? `“${antes.nombre}” ya se ve en la web` : `“${antes.nombre}” quedó oculta en la web`,
      );
    } else {
      this.toast.ok('Categoría guardada');
    }
    return true;
  }

  /** Sube o baja una categoría un lugar (cambia el orden de los chips del catálogo). */
  async moverCategoria(id: number, dir: -1 | 1): Promise<void> {
    const lista = [...this.categorias()].sort((a, b) => a.orden - b.orden || a.id - b.id);
    const i = lista.findIndex((c) => c.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= lista.length) return;
    // Renumera 1..n para que no queden órdenes repetidos.
    [lista[i], lista[j]] = [lista[j], lista[i]];
    const antes = this.categorias();
    const nuevas = lista.map((c, k) => ({ ...c, orden: k + 1 }));
    const cambiadas = nuevas.filter((c) => antes.find((a) => a.id === c.id)?.orden !== c.orden);
    this.categorias.set(nuevas);
    const res = await Promise.all(
      cambiadas.map((c) => this.db.from('categorias').update({ orden: c.orden }).eq('id', c.id)),
    );
    const error = res.find((r) => r.error)?.error;
    if (error) {
      this.categorias.set(antes);
      this.toast.error(mensajeError(error, 'No se pudo cambiar el orden.'));
    }
  }

  async eliminarCategoria(id: number): Promise<boolean> {
    const c = this.categorias().find((x) => x.id === id);
    if (!c) return false;
    if (this.productosPorCategoria().get(id)) {
      this.toast.error('Tiene productos cargados: pasalos a otra categoría antes de eliminarla.');
      return false;
    }
    const { error } = await this.db.from('categorias').delete().eq('id', id);
    if (error) {
      this.toast.error(mensajeError(error, 'No se pudo eliminar la categoría.'));
      return false;
    }
    this.categorias.update((l) => l.filter((x) => x.id !== id));
    this.toast.ok(`Categoría “${c.nombre}” eliminada`);
    return true;
  }

  private patchCategoria(id: number, cambios: Partial<Categoria>): void {
    this.categorias.update((l) => l.map((c) => (c.id === id ? { ...c, ...cambios } : c)));
  }

  // ── Precios ────────────────────────────────────────────────

  async setCosto(id: string, costo: number): Promise<boolean> {
    const p = this.productos().find((x) => x.id === id);
    if (!p) return false;
    const antes = p.costo_usd;
    this.patch(id, { costo_usd: costo });
    const { error } = await this.db.from('producto_costos').update({ costo_usd: costo }).eq('producto_id', id);
    if (error) {
      this.patch(id, { costo_usd: antes });
      this.toast.error(mensajeError(error, 'No se pudo guardar el costo.'));
      return false;
    }
    this.toast.ok(`Costo de “${p.nombre}” guardado`);
    return true;
  }

  // ── Pasadores ──────────────────────────────────────────────

  async cargarPasadores(): Promise<void> {
    const { data, error } = await this.db.from('pasadores').select('id, nombre, tipo, valor');
    if (error) {
      console.warn('No se pudieron cargar los pasadores', error);
      return;
    }
    this.pasadores.set(ordenarPasadores(data.map((r) => ({ ...r, tipo: r.tipo as Pasador['tipo'], valor: Number(r.valor) }))));
  }

  async crearPasador(tipo: Pasador['tipo'], valor: number): Promise<boolean> {
    if (this.pasadores().some((x) => x.tipo === tipo && x.valor === valor)) {
      this.toast.error(`Ya existe el pasador ${nombrePasador({ tipo, valor })}.`);
      return false;
    }
    const nombre = nombrePasador({ tipo, valor });
    const { data, error } = await this.db.from('pasadores').insert({ nombre, tipo, valor }).select('id').single();
    if (error) {
      this.toast.error(mensajeError(error, 'No se pudo crear el pasador.'));
      return false;
    }
    this.pasadores.update((l) => ordenarPasadores([...l, { id: data.id, nombre, tipo, valor }]));
    this.toast.ok(`Pasador ${nombre} agregado`);
    return true;
  }

  /** Lo saca del catálogo. Los productos que ya lo usan conservan su valor. */
  async eliminarPasador(id: number): Promise<boolean> {
    const pas = this.pasadores().find((x) => x.id === id);
    const { error } = await this.db.from('pasadores').delete().eq('id', id);
    if (error) {
      this.toast.error(mensajeError(error, 'No se pudo eliminar el pasador.'));
      return false;
    }
    this.pasadores.update((l) => l.filter((x) => x.id !== id));
    this.toast.ok(`Pasador ${pas?.nombre ?? ''} eliminado`);
    return true;
  }

  /** Pasador propio de un producto (15 %, 5 %, $3.000 fijo…). Optimista. */
  async setPasador(id: string, pasador: PasadorProducto): Promise<boolean> {
    const p = this.productos().find((x) => x.id === id);
    if (!p) return false;
    const antes = { pasador_pct: p.pasador_pct, pasador_ars: p.pasador_ars };
    const nuevo = { pasador_pct: pasador.pct, pasador_ars: pasador.ars };
    this.patch(id, nuevo);
    const { error } = await this.db.from('producto_costos').update(nuevo).eq('producto_id', id);
    if (error) {
      this.patch(id, antes);
      this.toast.error(mensajeError(error, 'No se pudo guardar el pasador.'));
      return false;
    }
    this.toast.ok(`Pasador de “${p.nombre}” guardado`);
    return true;
  }

  async saveConfig(cambios: Partial<ConfigPrecios>): Promise<boolean> {
    const antes = this.config();
    this.config.set({ ...antes, ...cambios });
    const { pasador_pct, ...resto } = cambios;
    try {
      if (Object.keys(resto).length) {
        const { error } = await this.db.from('configuracion_precios').update(resto).eq('id', true);
        if (error) throw error;
      }
      if (pasador_pct !== undefined && pasador_pct !== antes.pasador_pct) {
        const { error } = await this.db.rpc('aplicar_pasador_global', { p_pasador: pasador_pct });
        if (error) throw error;
        this.productos.update((l) => l.map((p) => ({ ...p, pasador_pct })));
      }
      this.toast.ok('Configuración de precios guardada');
      return true;
    } catch (e) {
      this.config.set(antes);
      this.toast.error(mensajeError(e, 'No se pudo guardar la configuración.'));
      return false;
    }
  }

  /** Dólar automático (DolarApi): se guarda sin aviso; si falla, queda el anterior. */
  async actualizarDolar(venta: number): Promise<void> {
    const antes = this.config();
    this.config.set({ ...antes, dolar_blue_venta: venta });
    const { error } = await this.db.from('configuracion_precios').update({ dolar_blue_venta: venta }).eq('id', true);
    if (error) {
      console.warn('No se pudo guardar el dólar', error);
      this.config.set(antes);
    }
  }

  // ── Productos ──────────────────────────────────────────────

  /** Inserta producto, costo y stock inicial. Devuelve el id. */
  async crearProducto(datos: DatosProducto, costo: number, stockInicial: number): Promise<string> {
    const { data, error } = await this.db.from('productos').insert(datos).select('id').single();
    if (error) throw error;
    const id = data.id;
    // El trigger ya creó la fila de costos con el pasador vigente.
    if (costo > 0) {
      const r = await this.db.from('producto_costos').update({ costo_usd: costo }).eq('producto_id', id);
      if (r.error) throw r.error;
    }
    if (stockInicial > 0) {
      const r = await this.db
        .from('movimientos_stock')
        .insert({ producto_id: id, cantidad: stockInicial, motivo: 'carga_inicial' });
      if (r.error) throw r.error;
    }
    return id;
  }

  async actualizarProducto(id: string, datos: DatosProducto, costo: number): Promise<void> {
    const { error } = await this.db.from('productos').update(datos).eq('id', id);
    if (error) throw error;
    const p = this.productos().find((x) => x.id === id);
    if (!p || p.costo_usd !== costo) {
      const r = await this.db.from('producto_costos').update({ costo_usd: costo }).eq('producto_id', id);
      if (r.error) throw r.error;
    }
  }

  /** Guarda datos de ficha sueltos (carga en lote) y actualiza la lista sin recargar. */
  async completarDatos(
    id: string,
    cambios: Partial<Pick<ProductoAdmin, 'marca' | 'genero' | 'presentacion' | 'descripcion' | 'ficha_tecnica'>>,
  ): Promise<boolean> {
    const { error } = await this.db.from('productos').update(cambios).eq('id', id);
    if (error) return false;
    this.productos.update((l) => l.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
    return true;
  }

  async eliminarProducto(id: string): Promise<boolean> {
    const p = this.productos().find((x) => x.id === id);
    const { error } = await this.db.from('productos').delete().eq('id', id);
    if (error) {
      this.toast.error(mensajeError(error, 'No se pudo eliminar el producto.'));
      return false;
    }
    // Las filas de fotos se borran en cascada; los archivos, a mano.
    if (p?.fotos.length) {
      await this.db.storage.from('productos').remove(p.fotos.map((f) => f.path));
    }
    this.productos.update((l) => l.filter((x) => x.id !== id));
    this.toast.ok(`“${p?.nombre ?? 'Producto'}” eliminado`);
    return true;
  }
}

function normalizarNombre(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** "Perfumes de nicho" a "perfumes-de-nicho". El slug no cambia aunque se renombre la categoría. */
export function slugDe(nombre: string): string {
  return normalizarNombre(nombre)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}
