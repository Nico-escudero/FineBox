import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AdminStore, Categoria } from '../shared/admin-store.service';
import { Icon } from '../shared/icon';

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
              @if (borrandoId() === c.id) {
                <div class="del-conf" role="group" [attr.aria-label]="'Confirmar eliminar ' + c.nombre">
                  <span>¿Eliminar?</span>
                  <button type="button" class="btn b-line del-sm" (click)="borrandoId.set(null)">No</button>
                  <button type="button" class="btn b-bad-solid del-sm" (click)="eliminar(c)">Sí</button>
                </div>
              } @else {
                <button
                  type="button"
                  class="cat-mv"
                  [disabled]="cantidad(c.id) > 0"
                  [attr.title]="cantidad(c.id) > 0 ? 'Tiene productos: no se puede eliminar' : null"
                  (click)="borrandoId.set(c.id)"
                  [attr.aria-label]="'Eliminar ' + c.nombre"
                >
                  <ad-icon name="basura" />
                </button>
              }
            </div>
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

  protected readonly lista = computed(() =>
    [...this.store.categorias()].sort((a, b) => a.orden - b.orden || a.id - b.id),
  );
  protected readonly nuevo = signal('');
  protected readonly nuevaVisible = signal(true);
  protected readonly creando = signal(false);
  protected readonly borrandoId = signal<number | null>(null);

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
    this.borrandoId.set(null);
    await this.store.eliminarCategoria(c.id);
  }
}
