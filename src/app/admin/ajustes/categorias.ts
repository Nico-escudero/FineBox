import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AdminStore, CampoFicha, Categoria, camposDe, claveCampo } from '../shared/admin-store.service';
import { ConfirmService } from '../shared/confirm.service';
import { Icon } from '../shared/icon';
import { ToastService } from '../shared/toast.service';

/**
 * Categorías del catálogo: crear, renombrar, ordenar, mostrar u ocultar en la
 * web y eliminar las que no tienen productos. El sitio arma sus chips con las
 * categorías visibles, en este orden.
 */
@Component({
  selector: 'ad-categorias',
  imports: [Icon],
  template: `
    <section class="panel" aria-labelledby="cat-tit" style="margin-bottom: 20px">
      <div class="ph">
        <div>
          <h2 id="cat-tit">Categorías</h2>
          <p>
            Las visibles aparecen como filtros en el catálogo de la web, en este orden. Una categoría oculta sigue
            sirviendo para el stock y los precios del panel.
          </p>
        </div>
      </div>

      <ul class="rows cats">
        @for (c of lista(); track c.id; let first = $first; let last = $last) {
          <li>
            <div class="cat-ord">
              <button
                type="button"
                class="cat-mv"
                [disabled]="first"
                (click)="store.moverCategoria(c.id, -1)"
                [attr.aria-label]="'Subir ' + c.nombre"
              >
                <ad-icon name="arriba" />
              </button>
              <button
                type="button"
                class="cat-mv"
                [disabled]="last"
                (click)="store.moverCategoria(c.id, 1)"
                [attr.aria-label]="'Bajar ' + c.nombre"
              >
                <ad-icon name="abajo" />
              </button>
            </div>

            <input
              class="inp cat-nm"
              [value]="c.nombre"
              maxlength="40"
              [attr.aria-label]="'Nombre de la categoría ' + c.nombre"
              (keydown.enter)="$any($event.target).blur()"
              (keydown.escape)="cancelar(c, $event)"
              (blur)="renombrar(c, $event)"
            />

            <button
              type="button"
              class="btn b-line cat-campos-btn"
              [class.on]="editandoId() === c.id"
              [attr.aria-expanded]="editandoId() === c.id"
              (click)="toggleCampos(c)"
            >
              Campos de la ficha <span class="num">{{ nCampos(c) }}</span>
            </button>

            <span class="ct num">{{ cantidad(c.id) }} {{ cantidad(c.id) === 1 ? 'producto' : 'productos' }}</span>

            <label class="tg">
              <input
                type="checkbox"
                role="switch"
                [checked]="c.visible_en_web"
                (change)="onVisible(c, $event)"
                [attr.aria-label]="'Mostrar ' + c.nombre + ' en la web'"
              />
              {{ c.visible_en_web ? 'Visible' : 'Oculta' }}
            </label>

            <div class="cat-del">
              <button
                type="button"
                class="cat-mv"
                [disabled]="cantidad(c.id) > 0"
                [attr.title]="cantidad(c.id) > 0 ? 'Tiene productos: no se puede eliminar' : null"
                (click)="eliminar(c)"
                [attr.aria-label]="'Eliminar ' + c.nombre"
              >
                <ad-icon name="basura" />
              </button>
            </div>

            @if (editandoId() === c.id) {
              <div class="cat-campos" role="group" [attr.aria-label]="'Campos de la ficha de ' + c.nombre">
                <p class="note">
                  Lo que se pide al cargar un producto de <b>{{ c.nombre }}</b> y se muestra en su ficha en la web.
                  El ejemplo es el texto gris de ayuda.
                </p>
                @if (borrador().length) {
                  <ol class="cmp-list">
                    @for (f of borrador(); track f.key; let i = $index, first = $first, last = $last) {
                      <li>
                        <div class="cat-ord">
                          <button type="button" class="cat-mv" [disabled]="first" (click)="moverCampo(i, -1)" [attr.aria-label]="'Subir ' + f.label">
                            <ad-icon name="arriba" />
                          </button>
                          <button type="button" class="cat-mv" [disabled]="last" (click)="moverCampo(i, 1)" [attr.aria-label]="'Bajar ' + f.label">
                            <ad-icon name="abajo" />
                          </button>
                        </div>
                        <input
                          class="inp"
                          maxlength="40"
                          [value]="f.label"
                          placeholder="Nombre del campo"
                          [attr.aria-label]="'Nombre del campo ' + (i + 1)"
                          (input)="editarCampo(i, 'label', $event)"
                        />
                        <input
                          class="inp"
                          maxlength="80"
                          [value]="f.placeholder"
                          placeholder="Ejemplo (opcional)"
                          [attr.aria-label]="'Ejemplo del campo ' + (i + 1)"
                          (input)="editarCampo(i, 'placeholder', $event)"
                        />
                        <button type="button" class="cat-mv" (click)="quitarCampo(i)" [attr.aria-label]="'Quitar ' + f.label">
                          <ad-icon name="basura" />
                        </button>
                      </li>
                    }
                  </ol>
                } @else {
                  <p class="note">Sin campos: al cargar un producto no se pide ficha técnica.</p>
                }
                <form class="cmp-new" (submit)="agregarCampo($event)">
                  <input
                    class="inp"
                    name="campo"
                    maxlength="40"
                    placeholder="Nuevo campo, ej.: Material"
                    autocomplete="off"
                    aria-label="Nombre del nuevo campo"
                    [value]="nuevoCampo()"
                    (input)="nuevoCampo.set($any($event.target).value)"
                  />
                  <button type="submit" class="btn b-line" [disabled]="!nuevoCampo().trim()">
                    <ad-icon name="cargar" />
                    Agregar campo
                  </button>
                </form>
                <div class="cmp-act">
                  <button type="button" class="btn b-line" (click)="cerrarCampos()">Cancelar</button>
                  <button type="button" class="btn b-or" [disabled]="!cambiaronCampos(c) || guardandoCampos()" (click)="guardarCampos(c)">
                    {{ guardandoCampos() ? 'Guardando…' : 'Guardar campos' }}
                  </button>
                </div>
              </div>
            }
          </li>
        }
      </ul>

      <form class="cat-new" (submit)="crear($event)">
        <label class="fl" style="flex: 1 1 240px">
          <span class="lbl">Nueva categoría</span>
          <input
            class="inp"
            name="nombre"
            maxlength="40"
            placeholder="Ej.: Relojes"
            autocomplete="off"
            [value]="nuevo()"
            (input)="nuevo.set($any($event.target).value)"
          />
        </label>
        <label class="tg">
          <input type="checkbox" role="switch" [checked]="nuevaVisible()" (change)="nuevaVisible.set($any($event.target).checked)" />
          {{ nuevaVisible() ? 'Visible en la web' : 'Solo en el panel' }}
        </label>
        <button type="submit" class="btn b-ink" [disabled]="!nuevo().trim() || creando()">
          <ad-icon name="cargar" />
          Agregar
        </button>
      </form>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Categorias {
  protected readonly store = inject(AdminStore);
  private readonly confirm = inject(ConfirmService);
  private readonly toast = inject(ToastService);

  protected readonly lista = computed(() =>
    [...this.store.categorias()].sort((a, b) => a.orden - b.orden || a.id - b.id),
  );
  protected readonly nuevo = signal('');
  protected readonly nuevaVisible = signal(true);
  protected readonly creando = signal(false);

  // ── Campos de la ficha ──
  protected readonly editandoId = signal<number | null>(null);
  protected readonly borrador = signal<CampoFicha[]>([]);
  protected readonly nuevoCampo = signal('');
  protected readonly guardandoCampos = signal(false);

  protected nCampos(c: Categoria): number {
    return camposDe(c).length;
  }

  protected async toggleCampos(c: Categoria): Promise<void> {
    if (this.editandoId() === c.id) {
      await this.cerrarCampos();
      return;
    }
    if (!(await this.puedeDescartar())) return;
    this.borrador.set(camposDe(c));
    this.nuevoCampo.set('');
    this.editandoId.set(c.id);
  }

  protected async cerrarCampos(): Promise<void> {
    if (!(await this.puedeDescartar())) return;
    this.editandoId.set(null);
  }

  /** Si hay cambios sin guardar en el editor abierto, pregunta antes de perderlos. */
  private async puedeDescartar(): Promise<boolean> {
    const id = this.editandoId();
    const c = id ? this.store.categorias().find((x) => x.id === id) : null;
    if (!c || !this.cambiaronCampos(c)) return true;
    return this.confirm.pedir({
      titulo: `¿Descartar los cambios en los campos de “${c.nombre}”?`,
      texto: 'Lo que cambiaste y no guardaste se pierde.',
      aceptar: 'Sí, descartar',
    });
  }

  protected cambiaronCampos(c: Categoria): boolean {
    return JSON.stringify(camposDe(c)) !== JSON.stringify(this.borrador());
  }

  protected editarCampo(i: number, prop: 'label' | 'placeholder', e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.borrador.update((l) => l.map((f, k) => (k === i ? { ...f, [prop]: v } : f)));
  }

  protected moverCampo(i: number, dir: -1 | 1): void {
    this.borrador.update((l) => {
      const j = i + dir;
      if (j < 0 || j >= l.length) return l;
      const copia = [...l];
      [copia[i], copia[j]] = [copia[j], copia[i]];
      return copia;
    });
  }

  protected async quitarCampo(i: number): Promise<void> {
    const f = this.borrador()[i];
    const ok = await this.confirm.pedir({
      titulo: `¿Quitar el campo “${f.label || 'sin nombre'}”?`,
      texto: 'Deja de pedirse y de verse en la web. Lo ya cargado en los productos no se borra: si lo volvés a agregar con el mismo nombre, reaparece.',
      aceptar: 'Sí, quitar',
    });
    if (!ok) return;
    this.borrador.update((l) => l.filter((_, k) => k !== i));
  }

  protected agregarCampo(e: Event): void {
    e.preventDefault();
    const label = this.nuevoCampo().trim();
    if (!label) return;
    const l = this.borrador();
    if (l.some((f) => f.label.trim().toLowerCase() === label.toLowerCase())) {
      this.toast.error(`Ya hay un campo “${label}”.`);
      return;
    }
    this.borrador.set([...l, { key: claveCampo(label, l.map((f) => f.key)), label, placeholder: '' }]);
    this.nuevoCampo.set('');
  }

  protected async guardarCampos(c: Categoria): Promise<void> {
    if (this.borrador().some((f) => !f.label.trim())) {
      this.toast.error('Hay un campo sin nombre: escribile uno o quitalo.');
      return;
    }
    this.guardandoCampos.set(true);
    const ok = await this.store.guardarCampos(c.id, this.borrador());
    this.guardandoCampos.set(false);
    if (ok) this.editandoId.set(null);
  }

  protected cantidad(id: number): number {
    return this.store.productosPorCategoria().get(id) ?? 0;
  }

  protected async crear(e: Event): Promise<void> {
    e.preventDefault();
    if (this.creando() || !this.nuevo().trim()) return;
    this.creando.set(true);
    const ok = await this.store.crearCategoria(this.nuevo(), this.nuevaVisible());
    this.creando.set(false);
    if (ok) {
      this.nuevo.set('');
      this.nuevaVisible.set(true);
    }
  }

  protected async renombrar(c: Categoria, e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const ok = await this.store.actualizarCategoria(c.id, { nombre: input.value });
    // Vacío, repetido o con error: vuelve el nombre guardado.
    if (!ok) input.value = this.store.categorias().find((x) => x.id === c.id)?.nombre ?? c.nombre;
  }

  protected cancelar(c: Categoria, e: Event): void {
    const input = e.target as HTMLInputElement;
    input.value = c.nombre;
    input.blur();
  }

  protected async onVisible(c: Categoria, e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const ok = await this.store.actualizarCategoria(c.id, { visible_en_web: input.checked });
    if (!ok) input.checked = c.visible_en_web;
  }

  protected async eliminar(c: Categoria): Promise<void> {
    const ok = await this.confirm.pedir({
      titulo: `¿Eliminar la categoría “${c.nombre}”?`,
      texto: 'Deja de aparecer en el panel y en la web. No se puede deshacer.',
    });
    if (!ok) return;
    await this.store.eliminarCategoria(c.id);
  }
}
