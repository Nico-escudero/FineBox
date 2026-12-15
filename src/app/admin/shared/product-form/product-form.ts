import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { mensajeError } from '../../../core/supabase/supabase.service';
import {
  AdminStore,
  DatosProducto,
  FotoAdmin,
  ProductoAdmin,
  nombreCompleto,
} from '../admin-store.service';
import { parsearNumero } from '../csv';
import { MAX_FOTOS, TIPOS_FOTO, aWebp, rutaFoto } from '../fotos';
import { Icon } from '../icon';
import { calcularPrecios, formato } from '../precios';
import { ToastService } from '../toast.service';

// ── Ficha técnica por categoría ─────────────────────────────

const FICHA_KEYS = [
  'notas_salida',
  'notas_corazon',
  'notas_fondo',
  'familia_olfativa',
  'aroma',
  'capacidad',
  'color',
  'condicion',
  'garantia',
  'bateria',
  'resistencia_agua',
  'conectividad',
  'chip',
  'memoria',
  'almacenamiento',
  'pantalla',
  'sabor',
  'caladas',
] as const;
type FichaKey = (typeof FICHA_KEYS)[number];

interface CampoFicha {
  key: FichaKey;
  label: string;
  placeholder: string;
  full?: boolean;
}

const PERFUME: CampoFicha[] = [
  { key: 'notas_salida', label: 'Notas de salida', placeholder: 'Ej.: bergamota, pimienta rosa' },
  { key: 'notas_corazon', label: 'Notas de corazón', placeholder: 'Ej.: lavanda, jazmín' },
  { key: 'notas_fondo', label: 'Notas de fondo', placeholder: 'Ej.: vainilla, ámbar' },
  { key: 'familia_olfativa', label: 'Familia olfativa', placeholder: 'Ej.: Oriental especiada' },
];

const FICHA_POR_CATEGORIA: Record<string, CampoFicha[]> = {
  arabes: PERFUME,
  disenador: PERFUME,
  vs: [{ key: 'aroma', label: 'Aroma', placeholder: 'Ej.: vainilla y sándalo' }],
  celulares: [
    { key: 'capacidad', label: 'Capacidad', placeholder: 'Ej.: 128 GB' },
    { key: 'color', label: 'Color', placeholder: 'Ej.: Negro espacial' },
    { key: 'condicion', label: 'Condición', placeholder: 'Ej.: Nuevo sellado' },
    { key: 'garantia', label: 'Garantía', placeholder: 'Ej.: 12 meses' },
  ],
  parlantes: [
    { key: 'bateria', label: 'Batería', placeholder: 'Ej.: hasta 12 h' },
    { key: 'resistencia_agua', label: 'Resistencia al agua', placeholder: 'Ej.: IP67' },
    { key: 'conectividad', label: 'Conectividad', placeholder: 'Ej.: Bluetooth 5.3', full: true },
  ],
  computadoras: [
    { key: 'chip', label: 'Chip', placeholder: 'Ej.: Apple M3' },
    { key: 'memoria', label: 'Memoria', placeholder: 'Ej.: 16 GB' },
    { key: 'almacenamiento', label: 'Almacenamiento', placeholder: 'Ej.: 512 GB SSD' },
    { key: 'pantalla', label: 'Pantalla', placeholder: 'Ej.: 13,6" Liquid Retina' },
  ],
  vapers: [
    { key: 'sabor', label: 'Sabor', placeholder: 'Ej.: Sandía ice' },
    { key: 'caladas', label: 'Caladas', placeholder: 'Ej.: 40.000' },
    { key: 'bateria', label: 'Batería', placeholder: 'Ej.: Recargable USB-C' },
  ],
};

const GENEROS = ['Femenino', 'Masculino', 'Unisex'];
/** Tipos sugeridos por categoría (los perfumes usan género). */
const TIPOS_POR_CATEGORIA: Record<string, string[]> = {
  vs: ['Body splash', 'Crema corporal', 'Kit de regalo'],
  celulares: ['Celular', 'Accesorio'],
  parlantes: ['Parlante portátil', 'Auriculares', 'Accesorio'],
  computadoras: ['Notebook', 'Tablet', 'Accesorio'],
  vapers: ['Descartable', 'Recargable'],
};

/** Mascota de FineBox que se ve en la web cuando el producto no tiene foto. */
const MASCOTA: Record<string, string> = {
  arabes: 'mascota-perfumes-arabes',
  disenador: 'mascota-perfumes-disenador',
  vs: 'mascota-victorias-secret',
  celulares: 'mascota-tecnologia',
  parlantes: 'mascota-tecnologia',
  computadoras: 'mascota-tecnologia',
};
const OTRO = 'Otro';

const esPerfume = (slug: string) => slug === 'arabes' || slug === 'disenador';

const ESTADO_WEB = (stock: number) =>
  stock > 2 ? 'Disponible' : stock > 0 ? 'Últimas unidades' : 'A pedido';
const ESTADO_CLASE = (stock: number) => (stock > 2 ? 'disp' : stock > 0 ? 'ultimas' : 'pedido');

// ── Validadores ─────────────────────────────────────────────

function numeroMayorIgualCero(c: AbstractControl<string>): ValidationErrors | null {
  if (!c.value?.trim()) return null;
  const n = parsearNumero(c.value);
  return n === null || n < 0 ? { numero: true } : null;
}

function enteroMayorIgualCero(c: AbstractControl<string>): ValidationErrors | null {
  if (!c.value?.trim()) return null;
  const n = Number(c.value.trim());
  return !Number.isInteger(n) || n < 0 ? { entero: true } : null;
}

function nombreNoVacio(c: AbstractControl<string>): ValidationErrors | null {
  return c.value?.trim() ? null : { required: true };
}

// ── Fotos en edición ───────────────────────────────────────

interface FotoItem {
  key: string;
  url: string;
  nombre: string;
  existente?: FotoAdmin;
  blob?: Blob;
}

type FichaGroup = FormGroup<Record<FichaKey, FormControl<string>>>;

@Component({
  selector: 'ad-product-form',
  imports: [ReactiveFormsModule, Icon],
  templateUrl: './product-form.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.compacto]': 'compacto()', style: 'display:block' },
})
export class ProductForm {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly toast = inject(ToastService);
  protected readonly store = inject(AdminStore);

  /** Producto a editar. Sin producto, el formulario carga uno nuevo. */
  readonly producto = input<ProductoAdmin | null>(null);
  /** Una sola columna (panel lateral). */
  readonly compacto = input(false);
  readonly guardado = output<string>();

  protected readonly fmt = formato;
  protected readonly uid = Math.random().toString(36).slice(2, 8);

  protected readonly form = this.fb.group({
    nombre: ['', [nombreNoVacio, Validators.maxLength(160)]],
    marca: ['', Validators.maxLength(80)],
    categoria_id: this.fb.control<number | null>(null, Validators.required),
    genero_tipo: [''],
    tipo_otro: ['', Validators.maxLength(60)],
    presentacion: ['', Validators.maxLength(60)],
    descripcion: ['', Validators.maxLength(600)],
    ficha: this.fb.group(
      Object.fromEntries(FICHA_KEYS.map((k) => [k, this.fb.control('', Validators.maxLength(160))])) as Record<
        FichaKey,
        FormControl<string>
      >,
    ) as FichaGroup,
    costo_usd: ['', numeroMayorIgualCero],
    stock_inicial: ['', enteroMayorIgualCero],
    visible_en_web: [true],
  });

  private readonly valor = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  private ultimoId: string | undefined | null = null;
  private forzarRecarga = false;

  protected readonly fotos = signal<FotoItem[]>([]);
  protected readonly procesandoFotos = signal(false);
  protected readonly arrastrando = signal(false);
  protected readonly guardando = signal(false);
  protected readonly intentoGuardar = signal(false);

  protected readonly editando = computed(() => !!this.producto());

  protected readonly categoriaSlug = computed(() => {
    const id = this.valor().categoria_id;
    return id ? this.store.categoriaSlug(id) : '';
  });
  protected readonly perfume = computed(() => esPerfume(this.categoriaSlug()));
  protected readonly camposFicha = computed(() => FICHA_POR_CATEGORIA[this.categoriaSlug()] ?? []);
  protected readonly presentacionEnFicha = computed(() => this.perfume() || this.categoriaSlug() === 'vs');

  protected readonly opcionesGeneroTipo = computed(() => {
    if (this.perfume()) return GENEROS;
    const base = TIPOS_POR_CATEGORIA[this.categoriaSlug()] ?? [];
    const actual = this.producto()?.tipo;
    const extra = actual && !base.includes(actual) && actual !== OTRO ? [actual] : [];
    return [...base, ...extra, OTRO];
  });

  // ── Vista previa ──
  protected readonly vista = computed(() => {
    const v = this.valor();
    const cfg = this.store.config();
    const costo = parsearNumero(v.costo_usd ?? '') ?? 0;
    const pasador = this.producto()?.pasador_pct ?? cfg.pasador_pct;
    const pasadorArs = this.producto()?.pasador_ars ?? 0;
    const stock = this.producto()?.stock ?? (Number(v.stock_inicial) || 0);
    const tag = this.tipoFinal() ?? this.generoFinal() ?? (v.categoria_id ? this.store.categoriaNombre(v.categoria_id) : null);
    return {
      marca: v.marca?.trim() || 'Marca',
      nombre: v.nombre?.trim() || 'Nombre del producto',
      tag,
      presentacion: v.presentacion?.trim() || null,
      estado: ESTADO_WEB(stock),
      estadoClase: ESTADO_CLASE(stock),
      mascota: `img/${MASCOTA[this.categoriaSlug()] ?? 'mascota-importados'}.webp`,
      visible: v.visible_en_web ?? true,
      foto: this.fotos()[0]?.url ?? null,
      costo,
      precios: costo > 0 ? calcularPrecios(costo, pasador, cfg, pasadorArs) : null,
    };
  });

  constructor() {
    // Cargar los datos del producto a editar (o el formulario vacío).
    // Solo se recarga al cambiar de producto o después de guardar: un cambio de
    // stock desde el panel no debe borrar lo que se está editando.
    effect(() => {
      const p = this.producto();
      untracked(() => {
        if (p?.id !== this.ultimoId || this.forzarRecarga) {
          this.ultimoId = p?.id;
          this.forzarRecarga = false;
          this.cargar(p);
        }
      });
    });
    // Al cambiar de categoría, si el género/tipo elegido ya no aplica, se limpia.
    effect(() => {
      const opciones = this.opcionesGeneroTipo();
      untracked(() => {
        const c = this.form.controls.genero_tipo;
        if (c.value && !opciones.includes(c.value)) c.setValue('');
      });
    });
    inject(DestroyRef).onDestroy(() => this.liberarUrls(this.fotos()));
  }

  private cargar(p: ProductoAdmin | null): void {
    this.liberarUrls(this.fotos());
    this.intentoGuardar.set(false);
    if (!p) {
      // Sin categoría por defecto: la ficha técnica aparece cuando se elige.
      this.form.reset({ categoria_id: null, visible_en_web: true });
      this.fotos.set([]);
      return;
    }
    const slug = this.store.categoriaSlug(p.categoria_id);
    const generoTipo = esPerfume(slug) ? (p.genero ?? '') : (p.tipo ?? '');
    this.form.reset({
      nombre: p.nombre,
      marca: p.marca ?? '',
      categoria_id: p.categoria_id,
      genero_tipo: generoTipo,
      tipo_otro: '',
      presentacion: p.presentacion ?? '',
      descripcion: p.descripcion ?? '',
      ficha: Object.fromEntries(FICHA_KEYS.map((k) => [k, p.ficha_tecnica[k] ?? ''])),
      costo_usd: p.costo_usd ? String(p.costo_usd).replace('.', ',') : '',
      stock_inicial: '',
      visible_en_web: p.visible_en_web,
    });
    this.fotos.set(
      p.fotos.map((f) => ({ key: f.id, url: this.store.fotoUrl(f.path), nombre: f.alt ?? p.nombre, existente: f })),
    );
  }

  // ── Género / tipo ──
  private generoFinal(): string | null {
    const v = this.form.controls.genero_tipo.value;
    return this.perfume() && GENEROS.includes(v) ? v : null;
  }

  private tipoFinal(): string | null {
    if (this.perfume()) return this.producto()?.tipo ?? null;
    const v = this.form.controls.genero_tipo.value;
    if (!v) return null;
    if (v === OTRO) return this.form.controls.tipo_otro.value.trim() || null;
    return v;
  }

  protected esOtro(): boolean {
    return !this.perfume() && this.valor().genero_tipo === OTRO;
  }

  // ── Errores ──
  protected error(campo: 'nombre' | 'categoria_id' | 'costo_usd' | 'stock_inicial'): string | null {
    const c = this.form.controls[campo];
    if (c.valid || !(c.touched || this.intentoGuardar())) return null;
    switch (campo) {
      case 'nombre':
        return 'Escribí el nombre del producto para poder guardarlo';
      case 'categoria_id':
        return 'Elegí una categoría';
      case 'costo_usd':
        return 'Poné un número mayor o igual a 0 (ej.: 57,50)';
      case 'stock_inicial':
        return 'Poné un número entero mayor o igual a 0';
    }
  }

  // ── Fotos ──
  protected onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.arrastrando.set(true);
  }

  protected onDrop(e: DragEvent): void {
    e.preventDefault();
    this.arrastrando.set(false);
    if (e.dataTransfer?.files) void this.agregarFotos(e.dataTransfer.files);
  }

  protected onFileInput(e: Event): void {
    const input = e.target as HTMLInputElement;
    if (input.files) void this.agregarFotos(input.files);
    input.value = '';
  }

  private async agregarFotos(lista: FileList): Promise<void> {
    const archivos = Array.from(lista);
    const validos = archivos.filter((f) => TIPOS_FOTO.includes(f.type));
    if (validos.length < archivos.length) this.toast.error('Solo fotos JPG, PNG o WEBP.');
    if (!validos.length) return;
    // Una sola foto por producto: la nueva reemplaza a la anterior.
    if (validos.length > MAX_FOTOS) this.toast.error(`Se usa una sola foto por producto: quedó “${validos[0].name}”.`);
    this.procesandoFotos.set(true);
    try {
      for (const f of validos.slice(0, MAX_FOTOS)) {
        try {
          const blob = await aWebp(f);
          const nueva = { key: crypto.randomUUID(), url: URL.createObjectURL(blob), nombre: f.name, blob };
          this.liberarUrls(this.fotos());
          this.fotos.set([nueva]);
        } catch {
          this.toast.error(`No se pudo procesar “${f.name}”.`);
        }
      }
    } finally {
      this.procesandoFotos.set(false);
    }
  }

  protected moverFoto(i: number, dir: -1 | 1): void {
    this.fotos.update((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const copia = [...l];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }

  protected quitarFoto(i: number): void {
    const f = this.fotos()[i];
    if (f?.blob) URL.revokeObjectURL(f.url);
    this.fotos.update((l) => l.filter((_, k) => k !== i));
  }

  private liberarUrls(l: FotoItem[]): void {
    for (const f of l) if (f.blob) URL.revokeObjectURL(f.url);
  }

  // ── Acciones ──
  protected limpiar(): void {
    this.cargar(this.producto());
  }

  private datos(): DatosProducto {
    const v = this.form.getRawValue();
    const ficha: Record<string, string> = {};
    for (const campo of this.camposFicha()) {
      const val = v.ficha[campo.key].trim();
      if (val) ficha[campo.key] = val;
    }
    return {
      categoria_id: v.categoria_id!,
      marca: v.marca.trim() || null,
      nombre: v.nombre.trim(),
      genero: this.generoFinal(),
      tipo: this.tipoFinal(),
      presentacion: v.presentacion.trim() || null,
      descripcion: v.descripcion.trim() || null,
      ficha_tecnica: ficha,
      visible_en_web: v.visible_en_web,
    };
  }

  protected async guardar(): Promise<void> {
    this.intentoGuardar.set(true);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.toast.error(
        this.form.controls.nombre.invalid
          ? 'Escribí el nombre del producto para poder guardarlo'
          : 'Revisá los campos marcados en rojo.',
      );
      return;
    }
    if (this.guardando() || this.procesandoFotos()) return;
    this.guardando.set(true);

    const datos = this.datos();
    const costo = parsearNumero(this.form.controls.costo_usd.value) ?? 0;
    const editado = this.producto();
    try {
      let id: string;
      if (editado) {
        id = editado.id;
        await this.store.actualizarProducto(id, datos, costo);
      } else {
        const stock = Number(this.form.controls.stock_inicial.value.trim() || 0);
        id = await this.store.crearProducto(datos, costo, stock);
      }

      const fallasFotos = await this.guardarFotos(id, nombreCompleto(datos), editado?.fotos ?? []);
      this.forzarRecarga = true;
      await this.store.recargarProducto(id);

      if (editado) {
        this.toast.ok(`Cambios de “${datos.nombre}” guardados`);
      } else {
        this.toast.ok(`“${datos.nombre}” quedó cargado en el stock`);
      }
      if (fallasFotos) this.toast.error(`No se pudieron subir ${fallasFotos} foto(s). Probá cargarlas de nuevo.`);
      this.guardado.emit(id);
    } catch (e) {
      this.toast.error(mensajeError(e, 'No se pudo guardar el producto.'));
    } finally {
      this.guardando.set(false);
    }
  }

  /** Sube fotos nuevas, borra las quitadas y guarda el orden. Devuelve cuántas fallaron. */
  private async guardarFotos(productoId: string, alt: string, antes: FotoAdmin[]): Promise<number> {
    const db = this.store.db;
    const actuales = this.fotos();
    let fallas = 0;

    const quedan = new Set(actuales.filter((f) => f.existente).map((f) => f.existente!.id));
    const quitadas = antes.filter((f) => !quedan.has(f.id));
    if (quitadas.length) {
      await db.from('producto_fotos').delete().in('id', quitadas.map((f) => f.id));
      await db.storage.from('productos').remove(quitadas.map((f) => f.path));
    }

    for (const [orden, f] of actuales.entries()) {
      if (f.existente) {
        if (f.existente.orden !== orden) {
          await db.from('producto_fotos').update({ orden }).eq('id', f.existente.id);
        }
        continue;
      }
      if (!f.blob) continue;
      const path = rutaFoto(productoId, f.nombre);
      const up = await db.storage.from('productos').upload(path, f.blob, {
        contentType: 'image/webp',
        cacheControl: '31536000',
        upsert: false,
      });
      if (up.error) {
        fallas++;
        continue;
      }
      const ins = await db.from('producto_fotos').insert({ producto_id: productoId, path, orden, alt });
      if (ins.error) {
        fallas++;
        await db.storage.from('productos').remove([path]);
      }
    }
    return fallas;
  }
}
