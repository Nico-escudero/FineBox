import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { mensajeError } from '../../core/supabase/supabase.service';
import { AdminStore, ProductoAdmin, nombreCompleto } from '../shared/admin-store.service';
import { normalizar, parsearCsv, parsearNumero } from '../shared/csv';
import { Icon } from '../shared/icon';
import { formato } from '../shared/precios';
import { ToastService } from '../shared/toast.service';

interface FilaImport {
  key: number;
  texto: string;
  marca: string | null;
  nombre: string;
  categoriaId: number | null;
  stock: number | null;
  costo: number | null;
  existente: ProductoAdmin | null;
}

const MARCA_IMPORTACION = 'finebox.importacion';

@Component({
  selector: 'ad-ajustes',
  imports: [Icon],
  templateUrl: './ajustes.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Ajustes {
  protected readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);
  protected readonly fmt = formato;
  protected readonly nombre = nombreCompleto;

  protected readonly filas = signal<FilaImport[]>([]);
  protected readonly archivo = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly importando = signal(false);
  protected readonly progreso = signal(0);
  protected readonly categoriaDefault = signal<number | null>(null);
  protected readonly ultimaImportacion = signal<string | null>(localStorage.getItem(MARCA_IMPORTACION));

  protected readonly nuevos = computed(() => this.filas().filter((f) => !f.existente));
  protected readonly existentes = computed(() => this.filas().filter((f) => f.existente));
  protected readonly conCambios = computed(
    () => this.existentes().filter((f) => this.cambiaStock(f) || this.cambiaCosto(f)).length,
  );
  protected readonly sinCategoria = computed(() => this.nuevos().filter((f) => !f.categoriaId).length);

  constructor() {
    void this.store.load();
  }

  protected cambiaStock(f: FilaImport): boolean {
    return !!f.existente && f.stock !== null && f.stock !== f.existente.stock;
  }

  protected cambiaCosto(f: FilaImport): boolean {
    return !!f.existente && f.costo !== null && f.costo !== f.existente.costo_usd;
  }

  protected async onArchivo(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set(null);
    this.filas.set([]);
    if (!/\.(csv|txt|tsv)$/i.test(file.name)) {
      this.error.set('Subí el archivo .csv (en Google Sheets: Archivo › Descargar › Valores separados por comas).');
      return;
    }
    await this.store.load();
    try {
      this.filas.set(this.leer(await file.text()));
      this.archivo.set(file.name);
      if (!this.filas().length) this.error.set('No encontramos productos en el archivo.');
    } catch (err) {
      this.error.set(err instanceof Error ? err.message : 'No pudimos leer el archivo.');
    }
  }

  private leer(texto: string): FilaImport[] {
    const tabla = parsearCsv(texto);
    const iHeader = tabla.findIndex((r) => r.some((c) => /^(producto|nombre|articulo|artículo|descripcion|descripción)/i.test(c.trim())));
    if (iHeader === -1) {
      throw new Error('No encontramos la columna “Producto”. Exportá la hoja LISTA DE PRECIOS con sus encabezados.');
    }
    const header = tabla[iHeader].map((c) => normalizar(c));
    const col = (re: RegExp) => header.findIndex((h) => re.test(h));
    const cProd = col(/^(producto|nombre|articulo|descripcion)/);
    const cCat = col(/categ/);
    const cStock = col(/^(stock|cant)/);
    const cCosto = col(/(compra|costo)/);
    if (cCosto === -1 && cStock === -1) {
      throw new Error('No encontramos las columnas de stock ni de precio de compra.');
    }

    const marcas = [...new Set(this.store.productos().map((p) => p.marca).filter((m): m is string => !!m))].sort(
      (a, b) => b.length - a.length,
    );
    const porNombre = new Map<string, ProductoAdmin>();
    for (const p of this.store.productos()) {
      porNombre.set(normalizar(nombreCompleto(p)), p);
      if (!porNombre.has(normalizar(p.nombre))) porNombre.set(normalizar(p.nombre), p);
    }
    const cats = this.store.categorias();

    const vistos = new Set<string>();
    const filas: FilaImport[] = [];
    for (const [i, r] of tabla.slice(iHeader + 1).entries()) {
      const texto = (r[cProd] ?? '').trim();
      if (!texto || /^total/i.test(texto)) continue;
      const clave = normalizar(texto);
      if (vistos.has(clave)) continue;
      vistos.add(clave);

      const marca = marcas.find((m) => clave.startsWith(normalizar(m) + ' ')) ?? null;
      const nombre = marca ? texto.slice(marca.length).trim() : texto;
      const catTxt = cCat >= 0 ? normalizar(r[cCat] ?? '') : '';
      const cat = catTxt
        ? cats.find((c) => normalizar(c.nombre) === catTxt || c.slug === catTxt || normalizar(c.nombre).includes(catTxt))
        : undefined;
      const stockN = cStock >= 0 ? parsearNumero(r[cStock]) : null;
      const costoN = cCosto >= 0 ? parsearNumero(r[cCosto]) : null;
      const existente = porNombre.get(clave) ?? null;
      filas.push({
        key: i,
        texto,
        marca,
        nombre,
        categoriaId: cat?.id ?? existente?.categoria_id ?? null,
        stock: stockN === null ? null : Math.max(0, Math.round(stockN)),
        costo: costoN === null ? null : Math.max(0, Math.round(costoN * 100) / 100),
        existente,
      });
    }
    return filas;
  }

  protected setCategoria(f: FilaImport, e: Event): void {
    const id = Number((e.target as HTMLSelectElement).value) || null;
    this.filas.update((l) => l.map((x) => (x.key === f.key ? { ...x, categoriaId: id } : x)));
  }

  protected setCategoriaDefault(e: Event): void {
    const id = Number((e.target as HTMLSelectElement).value) || null;
    this.categoriaDefault.set(id);
    if (id) this.filas.update((l) => l.map((x) => (!x.existente && !x.categoriaId ? { ...x, categoriaId: id } : x)));
  }

  protected descartar(): void {
    this.filas.set([]);
    this.archivo.set(null);
    this.error.set(null);
  }

  protected async confirmar(): Promise<void> {
    if (this.importando() || this.sinCategoria()) return;
    this.importando.set(true);
    this.progreso.set(0);
    const db = this.store.db;
    let creados = 0;
    let actualizados = 0;
    const errores: string[] = [];
    const nota = `Importado de la planilla (${this.archivo() ?? 'CSV'})`;

    for (const [i, f] of this.filas().entries()) {
      try {
        if (!f.existente) {
          await this.store.crearProducto(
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
          creados++;
        } else {
          let cambio = false;
          if (this.cambiaCosto(f)) {
            const r = await db.from('producto_costos').update({ costo_usd: f.costo! }).eq('producto_id', f.existente.id);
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
