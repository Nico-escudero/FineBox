import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { mensajeError } from '../../core/supabase/supabase.service';
import { AdminStore, ProductoAdmin, nombreCompleto } from '../shared/admin-store.service';
import { normalizar } from '../shared/csv';
import { aWebp, rutaFoto } from '../shared/fotos';
import { Parcial, leerArchivo, unirParciales } from '../shared/importar-planilla';
import { Icon } from '../shared/icon';
import { Categorias } from './categorias';
import { formato } from '../shared/precios';
import { ToastService } from '../shared/toast.service';

interface FilaImport {
  key: number;
  texto: string;
  marca: string | null;
  nombre: string;
  /** Sección de la planilla (PERFUMERIA, VAPERS…) o columna Categoría. */
  seccion: string | null;
  /** true si la sección coincidió sola con una categoría del panel. */
  catDetectada: boolean;
  categoriaId: number | null;
  stock: number | null;
  costo: number | null;
  pasador: number | null;
  existente: ProductoAdmin | null;
}

const MARCA_IMPORTACION = 'finebox.importacion';

@Component({
  selector: 'ad-ajustes',
  imports: [Icon, Categorias],
  templateUrl: './ajustes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ajustes {
  protected readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);
  protected readonly fmt = formato;
  protected readonly nombre = nombreCompleto;

  protected readonly filas = signal<FilaImport[]>([]);
  protected readonly archivos = signal<string[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly importando = signal(false);
  protected readonly progreso = signal(0);
  protected readonly ultimaImportacion = signal<string | null>(localStorage.getItem(MARCA_IMPORTACION));

  protected readonly nuevos = computed(() => this.filas().filter((f) => !f.existente));
  protected readonly existentes = computed(() => this.filas().filter((f) => f.existente));
  protected readonly conCambios = computed(() => this.existentes().filter((f) => this.cambia(f)).length);
  protected readonly sinCategoria = computed(() => this.nuevos().filter((f) => !f.categoriaId).length);
  /** Secciones de la planilla que no coinciden con ninguna categoría (ej. PERFUMERIA). */
  protected readonly seccionesSinCategoria = computed(() => [
    ...new Set(this.nuevos().filter((f) => !f.catDetectada).map((f) => f.seccion ?? 'Sin sección')),
  ]);

  // ── Encuadrar fotos ya cargadas ──
  protected readonly totalFotos = computed(() => this.store.productos().reduce((s, p) => s + p.fotos.length, 0));
  protected readonly encuadrando = signal(false);
  protected readonly encuadradas = signal(0);

  /**
   * Pasa las fotos ya subidas por el mismo proceso que las nuevas: recorta el
   * borde vacío y centra el producto, para que todos se vean del mismo tamaño.
   */
  protected async encuadrarFotos(): Promise<void> {
    if (this.encuadrando()) return;
    this.encuadrando.set(true);
    this.encuadradas.set(0);
    const db = this.store.db;
    let fallas = 0;
    for (const p of this.store.productos().filter((x) => x.fotos.length)) {
      for (const f of p.fotos) {
        try {
          const res = await fetch(this.store.fotoUrl(f.path), { cache: 'no-store' });
          if (!res.ok) throw new Error(String(res.status));
          const blob = await aWebp(await res.blob());
          const path = rutaFoto(p.id, nombreCompleto(p));
          const up = await db.storage
            .from('productos')
            .upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
          if (up.error) throw up.error;
          const upd = await db.from('producto_fotos').update({ path }).eq('id', f.id);
          if (upd.error) {
            await db.storage.from('productos').remove([path]);
            throw upd.error;
          }
          await db.storage.from('productos').remove([f.path]);
        } catch (e) {
          console.error(e);
          fallas++;
        }
        this.encuadradas.update((n) => n + 1);
      }
      await this.store.recargarProducto(p.id);
    }
    this.encuadrando.set(false);
    if (fallas) this.toast.error(`No se pudieron encuadrar ${fallas} foto(s). Probá de nuevo.`);
    else this.toast.ok('Fotos encuadradas: ya se ven todas del mismo tamaño');
  }

  constructor() {
    void this.store.load();
  }

  protected cambiaStock(f: FilaImport): boolean {
    return !!f.existente && f.stock !== null && f.stock !== f.existente.stock;
  }

  protected cambiaCosto(f: FilaImport): boolean {
    return !!f.existente && f.costo !== null && f.costo !== f.existente.costo_usd;
  }

  protected cambiaPasador(f: FilaImport): boolean {
    return !!f.existente && f.pasador !== null && f.pasador !== f.existente.pasador_pct;
  }

  protected cambia(f: FilaImport): boolean {
    return this.cambiaStock(f) || this.cambiaCosto(f) || this.cambiaPasador(f);
  }

  protected async onArchivo(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const files = [...(input.files ?? [])];
    input.value = '';
    if (!files.length) return;
    this.error.set(null);
    this.filas.set([]);
    const malo = files.find((f) => !/\.(csv|txt|tsv)$/i.test(f.name));
    if (malo) {
      this.error.set(
        `“${malo.name}” no es un CSV. En Google Sheets: Archivo › Descargar › Valores separados por comas (.csv), una vez por hoja.`,
      );
      return;
    }
    await this.store.load();
    try {
      const parciales: Parcial[][] = [];
      for (const f of files) {
        try {
          parciales.push(leerArchivo(await f.text()));
        } catch (err) {
          throw new Error(`${f.name}: ${err instanceof Error ? err.message : 'no pudimos leerlo.'}`);
        }
      }
      this.filas.set(this.combinar(parciales));
      this.archivos.set(files.map((f) => f.name));
      if (!this.filas().length) this.error.set('No encontramos productos en el archivo.');
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No pudimos leer el archivo.');
    }
  }

  private combinar(archivos: Parcial[][]): FilaImport[] {
    const unidos = unirParciales(archivos);

    const marcas = [...new Set(this.store.productos().map((p) => p.marca).filter((m): m is string => !!m))].sort(
      (a, b) => b.length - a.length,
    );
    const porNombre = new Map<string, ProductoAdmin>();
    for (const p of this.store.productos()) {
      porNombre.set(normalizar(nombreCompleto(p)), p);
      if (!porNombre.has(normalizar(p.nombre))) porNombre.set(normalizar(p.nombre), p);
    }
    const cats = this.store.categorias();

    return unidos.map((p, i) => {
      const clave = normalizar(p.texto);
      const marca = marcas.find((m) => clave.startsWith(normalizar(m) + ' ')) ?? null;
      const nombre = marca ? p.texto.slice(marca.length).trim() : p.texto;
      const sec = p.seccion ? normalizar(p.seccion) : '';
      const cat = sec
        ? cats.find((c) => normalizar(c.nombre) === sec || c.slug === sec || normalizar(c.nombre).includes(sec))
        : undefined;
      const existente = porNombre.get(clave) ?? null;
      return {
        key: i,
        texto: p.texto,
        marca,
        nombre,
        seccion: p.seccion,
        catDetectada: !!cat,
        categoriaId: cat?.id ?? existente?.categoria_id ?? null,
        stock: p.stock,
        costo: p.costo,
        pasador: p.pasador,
        existente,
      };
    });
  }

  protected setCategoria(f: FilaImport, e: Event): void {
    const id = Number((e.target as HTMLSelectElement).value) || null;
    this.filas.update((l) => l.map((x) => (x.key === f.key ? { ...x, categoriaId: id } : x)));
  }

  /** Aplica una categoría a todos los productos nuevos de una sección (después se puede cambiar fila por fila). */
  protected setCategoriaSeccion(seccion: string, e: Event): void {
    const id = Number((e.target as HTMLSelectElement).value) || null;
    if (!id) return;
    this.filas.update((l) =>
      l.map((x) => (!x.existente && !x.catDetectada && (x.seccion ?? 'Sin sección') === seccion ? { ...x, categoriaId: id } : x)),
    );
  }

  protected descartar(): void {
    this.filas.set([]);
    this.archivos.set([]);
    this.error.set(null);
  }

  protected async confirmar(): Promise<void> {
    if (this.importando() || this.sinCategoria()) return;
    this.importando.set(true);
    this.progreso.set(0);
    const db = this.store.db;
    const pasadorDefault = this.store.config().pasador_pct;
    let creados = 0;
    let actualizados = 0;
    const errores: string[] = [];
    const nota = `Importado de la planilla (${this.archivos().join(', ') || 'CSV'})`;

    for (const [i, f] of this.filas().entries()) {
      try {
        if (!f.existente) {
          const id = await this.store.crearProducto(
            {
              categoria_id: f.categoriaId!,
              marca: f.marca,
              nombre: f.nombre,
              genero: null,
              tipo: null,
              presentacion: null,
              descripcion: null,
              ficha_tecnica: {},
              visible_en_web: true,
            },
            f.costo ?? 0,
            f.stock ?? 0,
          );
          if (f.pasador !== null && f.pasador !== pasadorDefault) {
            const r = await db.from('producto_costos').update({ pasador_pct: f.pasador }).eq('producto_id', id);
            if (r.error) throw r.error;
          }
          creados++;
        } else {
          let cambio = false;
          const costos: { costo_usd?: number; pasador_pct?: number } = {};
          if (this.cambiaCosto(f)) costos.costo_usd = f.costo!;
          if (this.cambiaPasador(f)) costos.pasador_pct = f.pasador!;
          if (Object.keys(costos).length) {
            const r = await db.from('producto_costos').update(costos).eq('producto_id', f.existente.id);
            if (r.error) throw r.error;
            cambio = true;
          }
          if (this.cambiaStock(f)) {
            const r = await db.from('movimientos_stock').insert({
              producto_id: f.existente.id,
              cantidad: f.stock! - f.existente.stock,
              motivo: 'ajuste',
              nota,
            });
            if (r.error) throw r.error;
            cambio = true;
          }
          if (cambio) actualizados++;
        }
      } catch (e) {
        errores.push(`${f.texto}: ${mensajeError(e)}`);
      }
      this.progreso.set(Math.round(((i + 1) / this.filas().length) * 100));
    }

    await this.store.load(true);
    this.importando.set(false);
    const fecha = new Date().toLocaleDateString('es-AR');
    localStorage.setItem(MARCA_IMPORTACION, fecha);
    this.ultimaImportacion.set(fecha);
    if (errores.length) {
      this.toast.error(`${errores.length} fila(s) no se pudieron importar. La primera: ${errores[0]}`);
    }
    this.toast.ok(`Importación lista: ${creados} nuevos y ${actualizados} actualizados`);
    this.descartar();
  }
}
