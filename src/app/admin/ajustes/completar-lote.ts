import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { SLUGS_PERFUME } from '../../core/models/product.model';
import { AdminStore, ProductoAdmin, camposDe, nombreCompleto } from '../shared/admin-store.service';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icon';
import { generoDe, leerLote, normalizarEtiqueta, sinPuntoFinal } from '../shared/pegar-ficha';
import { ToastService } from '../shared/toast.service';

const TAM_TANDA = 25;

type Cambios = Partial<Pick<ProductoAdmin, 'marca' | 'genero' | 'presentacion' | 'descripcion' | 'ficha_tecnica'>>;

interface Propuesta {
  p: ProductoAdmin;
  cambios: Cambios;
  /** "Concentración: Eau de Parfum", para la vista previa. */
  detalle: string[];
}

const DESC_PERFUME =
  'dos o tres líneas sobre para qué ocasiones es (oficina, uso diario, salidas, noche, eventos) y en qué estación o clima rinde mejor; sin mencionar notas, aromas, ingredientes ni familia olfativa';
const DESC_OTRO = 'dos o tres líneas que ayuden a decidir la compra';

/**
 * Carga de fichas en lote: arma el pedido para Gemini con una tanda de
 * productos (todos, o solo los incompletos) y reparte la respuesta (un JSON con todos) en cada
 * producto. Lo que trae Gemini reemplaza lo cargado; lo que deja vacío no borra nada.
 */
@Component({
  selector: 'ad-completar-lote',
  imports: [Icon],
  template: `
    <section class="panel" aria-labelledby="lote-tit">
      <div class="ph">
        <div>
          <h2 id="lote-tit">Completar fichas en lote</h2>
          <p>
            Copiá el pedido, pegalo en Gemini y traé su respuesta acá. Lo que traiga Gemini reemplaza lo que ya
            estaba; si deja un dato vacío, se mantiene el anterior. Van de a {{ tam }} productos para que Gemini no
            corte la respuesta.
          </p>
        </div>
      </div>

      <div class="lote-bd">
        <div class="lote-tb">
          <label class="fl">
            <span class="lbl">Categoría</span>
            <select class="sel" (change)="setCategoria($event)">
              <option value="0">Todas</option>
              @for (c of store.categorias(); track c.id) {
                <option [value]="c.id" [selected]="categoria() === c.id">{{ c.nombre }}</option>
              }
            </select>
          </label>
          <label class="tg lote-sw">
            <input type="checkbox" role="switch" [checked]="soloIncompletos()" (change)="setSoloIncompletos($event)" />
            Solo los que tienen datos sin completar
          </label>
          <p class="note lote-n">
            <b class="num">{{ pendientes().length }}</b> producto{{ pendientes().length === 1 ? '' : 's' }}
            {{ soloIncompletos() ? 'con datos sin completar' : 'en total' }}
            @if (tandas().length > 1) {
              · {{ tandas().length }} tandas
            }
          </p>
        </div>

        @if (tandas().length) {
          <div class="lote-tandas" role="group" aria-label="Tandas">
            @for (t of tandas(); track $index; let i = $index) {
              <button
                type="button"
                [class.on]="tanda() === i"
                [class.hecha]="hechas().has(i)"
                [attr.aria-pressed]="tanda() === i"
                (click)="setTanda(i)"
              >
                @if (hechas().has(i)) {
                  <ad-icon name="check" />
                }
                Tanda {{ i + 1 }}
              </button>
            }
          </div>

          <ol class="lote-pasos">
            <li>
              <span>Copiá el pedido de la <b>tanda {{ tanda() + 1 }}</b> ({{ actual().length }} productos) y pegalo en Gemini.</span>
              <button type="button" class="btn b-ink" (click)="copiar()">Copiar pedido</button>
            </li>
            <li>
              <span>Pegá acá la respuesta completa de Gemini.</span>
            </li>
          </ol>
          <textarea
            class="inp ta pf-txt"
            rows="8"
            placeholder='[ { "id": "…", "Marca": "Armaf", "Concentración": "Eau de Parfum", … } ]'
            aria-label="Respuesta de Gemini"
            [value]="texto()"
            (input)="texto.set($any($event.target).value)"
          ></textarea>
          <div class="lote-act">
            <button type="button" class="btn b-line" [disabled]="!texto().trim()" (click)="revisar()">Ver qué se carga</button>
          </div>

          @if (propuestas(); as lista) {
            <div class="lote-prev">
              <h3>
                {{ conCambios(lista) }} producto{{ conCambios(lista) === 1 ? '' : 's' }} con cambios
                @if (noEncontrados()) {
                  <small>· {{ noEncontrados() }} sin coincidir (no se usan)</small>
                }
              </h3>
              <ul>
                @for (x of lista; track x.p.id) {
                  <li [class.vacio]="!x.detalle.length">
                    <b>{{ nombre(x.p) }}</b>
                    @if (x.detalle.length) {
                      <span>{{ x.detalle.join(' · ') }}</span>
                    } @else {
                      <span>Sin cambios: Gemini trajo lo mismo que ya estaba.</span>
                    }
                  </li>
                }
              </ul>
              <div class="lote-act">
                <button type="button" class="btn b-line" (click)="propuestas.set(null)">Cancelar</button>
                <button type="button" class="btn b-or" [disabled]="!conCambios(lista) || guardando()" (click)="aplicar(lista)">
                  {{ guardando() ? 'Guardando… ' + progreso() + '/' + conCambios(lista) : 'Guardar todo' }}
                </button>
              </div>
            </div>
          }
        } @else {
          <p class="note">
            No hay productos{{ soloIncompletos() ? ' con datos sin completar' : '' }}{{ categoria() ? ' en esta categoría' : '' }}.
          </p>
        }
      </div>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompletarLote {
  protected readonly store = inject(AdminStore);
  private readonly toast = inject(ToastService);
  private readonly confirm = inject(ConfirmService);

  protected readonly tam = TAM_TANDA;
  protected readonly nombre = nombreCompleto;
  protected readonly categoria = signal(0);
  protected readonly tanda = signal(0);
  protected readonly texto = signal('');
  protected readonly propuestas = signal<Propuesta[] | null>(null);
  protected readonly noEncontrados = signal(0);
  protected readonly guardando = signal(false);
  protected readonly progreso = signal(0);
  protected readonly hechas = signal(new Set<number>());

  /**
   * Foto de los incompletos al elegir la categoría: así las tandas no se
   * corren mientras se van completando.
   */
  private readonly foto = signal<string[] | null>(null);

  /** Por defecto van todos: lo que trae Gemini pisa lo cargado, así se repasa todo. */
  protected readonly soloIncompletos = signal(false);

  protected setSoloIncompletos(e: Event): void {
    this.soloIncompletos.set((e.target as HTMLInputElement).checked);
    this.reiniciar();
  }

  protected readonly pendientes = computed(() => {
    const cat = this.categoria();
    const solo = this.soloIncompletos();
    const falt = this.store.faltantes();
    return this.store
      .productos()
      .filter((p) => (!solo || falt.has(p.id)) && (!cat || p.categoria_id === cat))
      .sort(
        (a, b) =>
          (this.store.categoriaPorId().get(a.categoria_id)?.orden ?? 0) -
            (this.store.categoriaPorId().get(b.categoria_id)?.orden ?? 0) ||
          nombreCompleto(a).localeCompare(nombreCompleto(b)),
      );
  });

  protected readonly tandas = computed(() => {
    const ids = this.foto() ?? this.pendientes().map((p) => p.id);
    const out: string[][] = [];
    for (let i = 0; i < ids.length; i += TAM_TANDA) out.push(ids.slice(i, i + TAM_TANDA));
    return out;
  });

  protected readonly actual = computed(() => {
    const ids = this.tandas()[this.tanda()] ?? [];
    const porId = new Map(this.store.productos().map((p) => [p.id, p]));
    return ids.map((id) => porId.get(id)).filter((p): p is ProductoAdmin => !!p);
  });

  protected setCategoria(e: Event): void {
    this.categoria.set(Number((e.target as HTMLSelectElement).value));
    this.reiniciar();
  }

  protected setTanda(i: number): void {
    this.tanda.set(i);
    this.texto.set('');
    this.propuestas.set(null);
  }

  private reiniciar(): void {
    this.foto.set(null);
    this.hechas.set(new Set());
    this.setTanda(0);
  }

  private esPerfume(p: ProductoAdmin): boolean {
    return SLUGS_PERFUME.includes(this.store.categoriaSlug(p.categoria_id));
  }

  private conPresentacion(p: ProductoAdmin): boolean {
    return this.esPerfume(p) || this.store.categoriaSlug(p.categoria_id) === 'vs';
  }

  /** Claves que se piden para un producto, en orden. */
  private claves(p: ProductoAdmin): string[] {
    const perfume = this.esPerfume(p);
    return [
      'Marca',
      ...(perfume ? ['Género (Masculino | Femenino | Unisex)'] : []),
      ...this.store.camposCategoria(p.categoria_id).map((c) => c.label),
      ...(this.conPresentacion(p) ? ['Presentación'] : []),
      'Descripción para la web',
    ];
  }

  private pedido(): string {
    const lista = this.actual();
    const cats = new Map<number, ProductoAdmin>();
    for (const p of lista) if (!cats.has(p.categoria_id)) cats.set(p.categoria_id, p);
    const reglas = [...cats.entries()].map(
      ([id, p]) => `- ${this.store.categoriaNombre(id)}: ${this.claves(p).map((k) => `"${k}"`).join(', ')}`,
    );
    const hayPerfume = lista.some((p) => this.esPerfume(p));
    const productos = lista.map((p) => ({
      id: p.id,
      producto: nombreCompleto(p),
      categoria: this.store.categoriaNombre(p.categoria_id),
    }));
    return [
      'Te paso una lista de productos de una tienda de perfumes importados y tecnología. Completá la ficha de cada uno.',
      'Respondé SOLO con un JSON: un array con un objeto por producto, en el mismo orden, sin texto antes ni después.',
      'Cada objeto lleva "id" (copialo exactamente igual) y las claves de su categoría:',
      ...reglas,
      'Reglas:',
      '- Si no estás seguro de un dato, dejalo vacío (""). No inventes.',
      ...(hayPerfume
        ? [
            '- "Concentración": Eau de Parfum, Eau de Toilette, Extrait de Parfum, Parfum o Eau de Cologne.',
            '- "Presentación": el tamaño, por ejemplo "100 ml".',
            `- "Descripción para la web" en perfumes: ${DESC_PERFUME}.`,
          ]
        : []),
      `- "Descripción para la web" en lo que no es perfume: ${DESC_OTRO}.`,
      '',
      'Productos:',
      JSON.stringify(productos, null, 1),
    ].join('\n');
  }

  protected async copiar(): Promise<void> {
    // Desde que se copia el primer pedido, las tandas quedan fijas.
    if (!this.foto()) this.foto.set(this.tandas().flat());
    try {
      await navigator.clipboard.writeText(this.pedido());
      this.toast.ok(`Pedido de la tanda ${this.tanda() + 1} copiado: pegalo en Gemini.`);
    } catch {
      this.toast.error('No se pudo copiar el pedido.');
    }
  }

  protected revisar(): void {
    const items = leerLote(this.texto());
    if (!items?.length) {
      this.toast.error('No encontré un JSON con la lista de productos. Pegá la respuesta completa de Gemini.');
      return;
    }
    const tanda = this.actual();
    const porId = new Map(this.store.productos().map((p) => [p.id, p]));
    const porNombre = new Map(tanda.map((p) => [normalizarEtiqueta(nombreCompleto(p)), p]));
    const vistos = new Set<string>();
    const lista: Propuesta[] = [];
    let perdidos = 0;
    for (const m of items) {
      const p =
        porId.get(m.get('id') ?? '') ??
        porNombre.get(normalizarEtiqueta(m.get('producto') ?? m.get('nombre') ?? ''));
      if (!p || vistos.has(p.id)) {
        perdidos++;
        continue;
      }
      vistos.add(p.id);
      lista.push(this.proponer(p, m));
    }
    this.noEncontrados.set(perdidos);
    this.propuestas.set(lista);
  }

  /**
   * Qué cambiaría en un producto: todo lo que Gemini trae con valor y es
   * distinto de lo cargado (pisa lo anterior). Lo que viene vacío no borra nada.
   */
  private proponer(p: ProductoAdmin, m: Map<string, string>): Propuesta {
    const tomar = (...claves: string[]): string | null => {
      for (const k of claves) {
        const v = m.get(normalizarEtiqueta(k))?.trim();
        if (v) return v;
      }
      return null;
    };
    const cambios: Cambios = {};
    const detalle: string[] = [];
    const distinto = (antes: string | null | undefined, ahora: string) => (antes ?? '').trim() !== ahora;

    const marca = tomar('marca');
    if (marca && distinto(p.marca, marca)) {
      cambios.marca = marca;
      detalle.push(`Marca: ${marca}`);
    }
    if (this.esPerfume(p)) {
      const g = tomar('genero', 'genero masculino femenino unisex', 'sexo');
      const gen = g ? generoDe(g) : null;
      if (gen && gen !== p.genero) {
        cambios.genero = gen;
        detalle.push(`Género: ${gen}`);
      }
    }
    const ficha = { ...p.ficha_tecnica };
    let cambioFicha = false;
    for (const c of camposDe(this.store.categoriaPorId().get(p.categoria_id))) {
      const v = tomar(c.label, c.key);
      if (!v) continue;
      const limpio = sinPuntoFinal(v);
      if (!distinto(ficha[c.key], limpio)) continue;
      ficha[c.key] = limpio;
      cambioFicha = true;
      detalle.push(`${c.label}: ${limpio}`);
    }
    if (cambioFicha) cambios.ficha_tecnica = ficha;
    if (this.conPresentacion(p)) {
      const v = tomar('presentacion', 'contenido', 'tamano');
      const limpio = v ? sinPuntoFinal(v) : null;
      if (limpio && distinto(p.presentacion, limpio)) {
        cambios.presentacion = limpio;
        detalle.push(`Presentación: ${limpio}`);
      }
    }
    const desc = tomar('descripcion para la web', 'descripcion');
    if (desc && distinto(p.descripcion, desc)) {
      cambios.descripcion = desc;
      detalle.push('Descripción');
    }
    return { p, cambios, detalle };
  }

  protected conCambios(lista: Propuesta[]): number {
    return lista.filter((x) => x.detalle.length).length;
  }

  protected async aplicar(lista: Propuesta[]): Promise<void> {
    const conDatos = lista.filter((x) => x.detalle.length);
    const ok = await this.confirm.pedir({
      titulo: `¿Guardar los datos en ${conDatos.length} producto${conDatos.length === 1 ? '' : 's'}?`,
      texto: 'Lo que trae Gemini reemplaza lo que estaba cargado. Después lo podés corregir uno por uno.',
      aceptar: 'Sí, guardar',
      peligro: false,
    });
    if (!ok) return;
    this.guardando.set(true);
    this.progreso.set(0);
    let fallas = 0;
    // De a 5 a la vez para no saturar la base.
    for (let i = 0; i < conDatos.length; i += 5) {
      const res = await Promise.all(conDatos.slice(i, i + 5).map((x) => this.store.completarDatos(x.p.id, x.cambios)));
      fallas += res.filter((r) => !r).length;
      this.progreso.set(Math.min(i + 5, conDatos.length));
    }
    this.guardando.set(false);
    const guardados = conDatos.length - fallas;
    if (fallas) this.toast.error(`No se pudieron guardar ${fallas} producto${fallas === 1 ? '' : 's'}. Probá de nuevo.`);
    if (guardados) this.toast.ok(`Listo: ${guardados} producto${guardados === 1 ? '' : 's'} completado${guardados === 1 ? '' : 's'}.`);
    if (!fallas) {
      this.hechas.update((s) => new Set(s).add(this.tanda()));
      this.texto.set('');
      this.propuestas.set(null);
      if (this.tanda() + 1 < this.tandas().length) this.tanda.update((t) => t + 1);
    }
  }
}
