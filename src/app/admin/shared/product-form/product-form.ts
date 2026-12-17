import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  Injector,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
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
import { SLUGS_PERFUME } from '../../../core/models/product.model';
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
import { ConfirmService } from '../confirm.service';
import {
  generoDe,
  leerFichaPegada,
  nombreSinConcentracion,
  normalizarEtiqueta,
  separarConcentracion,
  separarGenero,
  sinPuntoFinal,
} from '../pegar-ficha';
import { Icon } from '../icon';
import { calcularPrecios, formato } from '../precios';
import { ToastService } from '../toast.service';

// ── Género / tipo por categoría ─────────────────────────────
// Los campos de la ficha técnica viven en categorias.campos (se editan en Ajustes).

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
  nicho: 'mascota-perfumes-disenador',
  vs: 'mascota-victorias-secret',
  celulares: 'mascota-tecnologia',
  parlantes: 'mascota-tecnologia',
  computadoras: 'mascota-tecnologia',
};
const OTRO = 'Otro';

const esPerfume = (slug: string) => SLUGS_PERFUME.includes(slug);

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

type FichaGroup = FormGroup<Record<string, FormControl<string>>>;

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
  private readonly confirm = inject(ConfirmService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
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
    presentacion: ['', Validators.maxLength(160)],
    descripcion: ['', Validators.maxLength(600)],
    // Se completa sola con los campos de cada categoría (ver fichaCtrl).
    ficha: new FormGroup({}) as FichaGroup,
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
  protected readonly camposFicha = computed(() => this.store.camposCategoria(this.valor().categoria_id));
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
      ficha: this.valoresFicha(p),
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

  /** Error de largo (marca, presentación, descripción, ficha…). */
  protected errorLargo(c: AbstractControl): string | null {
    if (c.valid || !(c.touched || this.intentoGuardar())) return null;
    const e = c.errors?.['maxlength'] as { requiredLength: number; actualLength: number } | undefined;
    return e ? `Máximo ${e.requiredLength} caracteres (tiene ${e.actualLength}).` : 'Revisá este campo.';
  }

  /**
   * Solo cuentan los campos que se ven: la ficha de otra categoría o "¿Qué tipo?"
   * oculto no se guardan, así que no frenan el guardado.
   */
  private hayErroresVisibles(): boolean {
    const c = this.form.controls;
    const ocultos = new Set<AbstractControl>([c.ficha]);
    if (!this.esOtro()) ocultos.add(c.tipo_otro);
    const base = Object.values(c).some((ctrl) => !ocultos.has(ctrl) && ctrl.invalid);
    return base || this.camposFicha().some((f) => this.fichaCtrl(f.key).invalid);
  }

  /** Control de un campo de la ficha; lo crea la primera vez que se pide. */
  protected fichaCtrl(key: string): FormControl<string> {
    const g = this.form.controls.ficha;
    let c = g.controls[key];
    if (!c) {
      c = new FormControl('', { nonNullable: true, validators: Validators.maxLength(160) });
      // Sin evento: se llama desde la plantilla.
      g.addControl(key, c, { emitEvent: false });
    }
    return c;
  }

  /** Valores de la ficha para reset(): todo lo que tiene el producto más los campos de su categoría. */
  private valoresFicha(p: ProductoAdmin): Record<string, string> {
    const keys = new Set([...Object.keys(p.ficha_tecnica), ...this.store.camposCategoria(p.categoria_id).map((c) => c.key)]);
    // reset() deja vacíos los controles que no vienen en el objeto: se incluyen todos.
    for (const k of Object.keys(this.form.controls.ficha.controls)) keys.add(k);
    const out: Record<string, string> = {};
    for (const k of keys) {
      this.fichaCtrl(k);
      out[k] = p.ficha_tecnica[k] ?? '';
    }
    return out;
  }

  // ── Pegar ficha (JSON o texto de Gemini/ChatGPT) ──
  private readonly dlgPegar = viewChild<ElementRef<HTMLDialogElement>>('dlgPegar');
  protected readonly textoPegado = signal('');

  protected abrirPegar(): void {
    this.textoPegado.set('');
    this.dlgPegar()?.nativeElement.showModal();
  }

  protected cerrarPegar(): void {
    this.dlgPegar()?.nativeElement.close();
  }

  /** Pedido listo para pegar en Gemini, con las claves exactas de esta categoría. */
  protected readonly pedidoIA = computed(() => {
    const v = this.valor();
    const catId = v.categoria_id ?? null;
    const producto = [v.marca?.trim(), v.nombre?.trim()].filter(Boolean).join(' ') || '[nombre del producto]';
    const plantilla: Record<string, string> = {
      Nombre: 'Solo el nombre del producto: sin marca, concentración (EDP, EDT…) ni tamaño',
      Marca: '',
    };
    // Siempre va: con categoría elegida, esa; si no, las opciones para que elija.
    plantilla['Categoría'] = catId
      ? this.store.categoriaNombre(catId)
      : this.store.categorias().map((c) => c.nombre).join(' | ');
    if (!catId || this.perfume()) plantilla['Género'] = 'Masculino | Femenino | Unisex';
    // En perfumes las notas ya van en la ficha: la descripción habla de cuándo usarlo.
    plantilla['Descripción para la web'] =
      !catId || this.perfume()
        ? 'Si es perfume: dos o tres líneas sobre para qué ocasiones es (oficina, uso diario, salidas, noche, eventos) y en qué estación o clima rinde mejor. No menciones notas, aromas, ingredientes ni familia olfativa'
        : 'Dos o tres líneas que ayuden a decidir la compra';
    for (const c of this.store.camposCategoria(catId)) plantilla[c.label] = c.placeholder;
    // Sin categoría elegida todavía, igual se pide la concentración por si es un perfume.
    if (!catId) plantilla['Concentración'] = 'Solo si es perfume: Eau de Parfum, Eau de Toilette, Extrait de Parfum…';
    plantilla['Presentación'] = 'Ej.: 100 ml';
    return [
      `Dame la ficha de este producto: ${producto}.`,
      'Respondé solo con un JSON, sin texto antes ni después, usando exactamente estas claves',
      '(los valores de ejemplo son orientativos; si no sabés un dato, dejalo vacío):',
      JSON.stringify(plantilla, null, 2),
    ].join('\n');
  });

  protected async copiarPedido(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.pedidoIA());
      this.toast.ok('Pedido copiado: pegalo en Gemini y traé la respuesta acá.');
    } catch {
      this.toast.error('No se pudo copiar. Seleccioná el texto a mano.');
    }
  }

  /** Reparte lo pegado en los campos del formulario. */
  protected aplicarPegado(): void {
    const m = leerFichaPegada(this.textoPegado());
    if (!m.size) {
      this.toast.error('No reconocí ningún campo. Pegá el JSON o líneas “Campo: valor”.');
      return;
    }
    const usados = new Set<string>();
    const tomar = (...claves: string[]): string | null => {
      for (const k of claves) {
        const v = m.get(normalizarEtiqueta(k));
        if (v) {
          usados.add(normalizarEtiqueta(k));
          return v;
        }
      }
      return null;
    };
    const f = this.form.controls;
    let n = 0;
    const poner = (c: FormControl<string>, v: string | null): void => {
      if (!v) return;
      c.setValue(v);
      c.markAsDirty();
      n++;
    };

    // La categoría primero: define qué campos de ficha hay.
    const cat = tomar('categoria', 'categoría');
    if (cat) {
      const nc = normalizarEtiqueta(cat);
      const c = this.store.categorias().find((x) => normalizarEtiqueta(x.nombre) === nc || x.slug === nc);
      if (c) {
        f.categoria_id.setValue(c.id);
        f.categoria_id.markAsDirty();
        n++;
      }
    }
    const nombre = tomar('nombre', 'nombre del producto', 'producto');
    // La concentración va en su campo, no en el nombre.
    poner(f.nombre, nombre && separarGenero(nombreSinConcentracion(nombre)).nombre);
    poner(f.marca, tomar('marca'));
    poner(f.descripcion, tomar('descripcion para la web', 'descripcion web', 'descripcion'));
    const pres = tomar('presentacion', 'contenido', 'tamano', 'volumen');
    poner(f.presentacion, pres && sinPuntoFinal(pres));

    const catId = f.categoria_id.value;
    const slug = catId ? this.store.categoriaSlug(catId) : '';
    if (esPerfume(slug)) {
      const g = tomar('genero', 'sexo');
      const gen = g ? generoDe(g) : null;
      if (gen) {
        f.genero_tipo.setValue(gen);
        n++;
      }
    } else if (slug) {
      const t = tomar('tipo');
      if (t) {
        const opcion = (TIPOS_POR_CATEGORIA[slug] ?? []).find((o) => normalizarEtiqueta(o) === normalizarEtiqueta(t));
        f.genero_tipo.setValue(opcion ?? OTRO);
        if (!opcion) f.tipo_otro.setValue(t);
        n++;
      }
    }

    for (const campo of this.store.camposCategoria(catId)) {
      const v = tomar(campo.label, campo.key);
      poner(this.fichaCtrl(campo.key), v && sinPuntoFinal(v));
    }

    if (!n) {
      this.toast.error('No encontré campos que coincidan con este formulario.');
      return;
    }
    this.cerrarPegar();
    const sobran = [...m.keys()].filter((k) => !usados.has(k));
    this.toast.ok(
      `Se completaron ${n} campo${n === 1 ? '' : 's'}. Revisalos antes de guardar.` +
        (sobran.length ? ` No usé: ${sobran.join(', ')}.` : ''),
    );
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

  protected async quitarFoto(i: number): Promise<void> {
    const ok = await this.confirm.pedir({
      titulo: `¿Borrar la foto ${i + 1}?`,
      texto: 'Se saca del producto cuando guardes los cambios.',
      aceptar: 'Sí, borrar',
    });
    if (!ok) return;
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
    // Lo cargado en campos que ya no están en la ficha de la categoría se conserva
    // (la web no lo muestra); si cambió de categoría, se descarta.
    const p = this.producto();
    const ficha: Record<string, string> = p && p.categoria_id === v.categoria_id ? { ...p.ficha_tecnica } : {};
    for (const campo of this.camposFicha()) {
      const val = (this.fichaCtrl(campo.key).value as string).trim();
      if (val) ficha[campo.key] = val;
      else delete ficha[campo.key];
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

  /** En perfumes, concentración y género van en sus campos: si quedaron en el nombre, se mueven. */
  private moverConcentracionDelNombre(): void {
    if (!this.perfume()) return;
    const f = this.form.controls.nombre;
    const { nombre, concentracion } = separarConcentracion(f.value);
    if (concentracion) {
      f.setValue(nombre);
      if (this.camposFicha().some((c) => c.key === 'concentracion')) {
        const c = this.fichaCtrl('concentracion');
        if (!c.value.trim()) c.setValue(concentracion);
      }
    }
    const sinGenero = separarGenero(f.value);
    if (sinGenero.genero) {
      f.setValue(sinGenero.nombre);
      const g = this.form.controls.genero_tipo;
      if (!g.value) g.setValue(sinGenero.genero);
    }
  }

  protected async guardar(): Promise<void> {
    this.moverConcentracionDelNombre();
    this.intentoGuardar.set(true);
    this.form.markAllAsTouched();
    if (this.hayErroresVisibles()) {
      this.toast.error(
        this.form.controls.nombre.invalid
          ? 'Escribí el nombre del producto para poder guardarlo'
          : 'Revisá los campos marcados en rojo.',
      );
      // Lleva al primer campo con error (puede estar más arriba en la pantalla).
      afterNextRender(
        () => {
          const campo = this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid="true"]');
          campo?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          campo?.focus({ preventScroll: true });
        },
        { injector: this.injector },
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
