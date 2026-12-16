import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Tables } from '../../core/supabase.types';
import { AdminStore, nombreCompleto } from '../shared/admin-store.service';
import { formato } from '../shared/precios';

const MAX_FILAS = 6;

@Component({
  selector: 'ad-resumen',
  imports: [RouterLink],
  template: `
    <section class="hello" aria-labelledby="hola">
      <img src="img/mascota-mayorista.webp" alt="" width="240" height="211" />
      <div>
        <h2 id="hola">{{ saludo() }}, Sole</h2>
        <p>
          Hay {{ plural(cifras().sin_stock, 'producto') }} sin stock y
          {{ cifras().sin_costo }} sin costo cargado.
        </p>
      </div>
      <a class="btn b-or" routerLink="../stock" [queryParams]="{ filtro: 'sin-stock' }">Ver lo que falta</a>
    </section>

    <section class="panel stats" aria-label="Cifras del stock">
      <div class="stat">
        <b>{{ cargando() ? '–' : fmt.entero(cifras().productos_cargados) }}</b>
        <span>Productos cargados</span>
      </div>
      <div class="stat">
        <b>{{ cargando() ? '–' : fmt.entero(cifras().unidades_en_stock) }}</b>
        <span>Unidades en stock</span>
      </div>
      <div class="stat">
        <b class="warn">{{ cargando() ? '–' : fmt.entero(cifras().sin_stock) }}</b>
        <span>Sin stock</span>
      </div>
      <div class="stat">
        <b>{{ cargando() ? '–' : 'US$ ' + fmt.entero(cifras().stock_valorizado_usd) }}</b>
        <span>Stock valorizado a costo</span>
      </div>
    </section>

    <div class="two">
      <section class="panel" aria-labelledby="reponer">
        <div class="ph">
          <div>
            <h2 id="reponer">Para reponer</h2>
            <p>Productos sin stock</p>
          </div>
          <a class="link" routerLink="../stock" [queryParams]="{ filtro: 'sin-stock' }">Ver todos</a>
        </div>
        <ul class="rows">
          @if (store.loading() && !store.productos().length) {
            @for (i of [1, 2, 3]; track i) {
              <li><span class="sk" style="width: 60%"></span></li>
            }
          } @else {
            @for (p of reponer(); track p.id) {
              <li>
                <span class="nm">{{ nombre(p) }}</span>
                <span class="ct">{{ store.categoriaNombre(p.categoria_id) }}</span>
                <span class="chip c-out">Sin stock</span>
              </li>
            } @empty {
              <li class="vacio">Todo tiene stock. Bien ahí.</li>
            }
          }
        </ul>
      </section>

      <section class="panel" aria-labelledby="sincosto">
        <div class="ph">
          <div>
            <h2 id="sincosto">Falta el costo</h2>
            <p>Sin costo no se calculan los precios</p>
          </div>
          <a class="link" routerLink="../precios">Ir a precios</a>
        </div>
        <ul class="rows">
          @if (store.loading() && !store.productos().length) {
            @for (i of [1, 2, 3]; track i) {
              <li><span class="sk" style="width: 55%"></span></li>
            }
          } @else {
            @for (p of faltaCosto(); track p.id) {
              <li>
                <span class="nm">{{ nombre(p) }}</span>
                <span class="ct">{{ store.categoriaNombre(p.categoria_id) }}</span>
                <span class="chip c-low num">USD 0</span>
              </li>
            } @empty {
              <li class="vacio">Todos los productos tienen costo.</li>
            }
          }
        </ul>
      </section>
    </div>

    <section class="panel web-off" aria-labelledby="fueraweb">
      <div class="ph">
        <div>
          <h2 id="fueraweb">No se ven en la web</h2>
          <p>
            {{
              fueraDeLaWeb().length
                ? plural(fueraDeLaWeb().length, 'producto') + ' cargados que tus clientes no ven'
                : 'Productos ocultos o de categorías que el sitio no muestra'
            }}
          </p>
        </div>
        @if (fueraDeLaWeb().length) {
          <a class="link" routerLink="../stock" [queryParams]="{ filtro: 'ocultos' }">Ver todos</a>
        }
      </div>
      <ul class="rows">
        @if (store.loading() && !store.productos().length) {
          @for (i of [1, 2]; track i) {
            <li><span class="sk" style="width: 50%"></span></li>
          }
        } @else {
          @for (x of fueraDeLaWebFilas(); track x.p.id) {
            <li>
              <span class="nm">{{ nombre(x.p) }}</span>
              <span class="ct">{{ store.categoriaNombre(x.p.categoria_id) }}</span>
              <span class="chip c-mut">{{ x.motivo }}</span>
            </li>
          } @empty {
            <li class="vacio">Todos los productos cargados se ven en la web.</li>
          }
        }
      </ul>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Resumen {
  protected readonly store = inject(AdminStore);
  protected readonly fmt = formato;
  protected readonly nombre = nombreCompleto;

  /** Cifras de la vista resumen_admin. */
  private readonly vista = signal<Tables<'resumen_admin'> | null>(null);
  protected readonly cargando = computed(() => !this.vista() && !this.store.productos().length);

  /**
   * La vista manda al entrar; si después se cambia stock o costo en esta
   * sesión, las cifras se recalculan con los mismos criterios.
   */
  protected readonly cifras = computed(() => {
    const prods = this.store.productos();
    const v = this.vista();
    if (!prods.length && v) {
      return {
        productos_cargados: v.productos_cargados ?? 0,
        unidades_en_stock: v.unidades_en_stock ?? 0,
        sin_stock: v.sin_stock ?? 0,
        sin_costo: v.sin_costo ?? 0,
        stock_valorizado_usd: Number(v.stock_valorizado_usd ?? 0),
      };
    }
    return {
      productos_cargados: prods.length,
      unidades_en_stock: prods.reduce((a, p) => a + p.stock, 0),
      sin_stock: prods.filter((p) => p.stock === 0).length,
      sin_costo: prods.filter((p) => p.costo_usd === 0).length,
      stock_valorizado_usd: prods.reduce((a, p) => a + p.stock * p.costo_usd, 0),
    };
  });

  protected readonly reponer = computed(() => this.store.sinStock().slice(0, MAX_FILAS));
  protected readonly faltaCosto = computed(() => this.store.sinCosto().slice(0, MAX_FILAS));
  protected readonly fueraDeLaWeb = this.store.fueraDeLaWeb;
  protected readonly fueraDeLaWebFilas = computed(() => this.fueraDeLaWeb().slice(0, MAX_FILAS));

  private recargado = false;
  protected readonly saludo = signal(this.calcularSaludo());

  constructor() {
    void this.cargarVista();
    // Si la vista y el store difieren (otro dispositivo cambió algo), recargá el store.
    effect(() => {
      const v = this.vista();
      const n = this.store.productos().length;
      if (v && n && v.productos_cargados !== n && !this.recargado) {
        this.recargado = true;
        void this.store.load(true);
      }
    });
  }

  private async cargarVista(): Promise<void> {
    const { data } = await this.store.db.from('resumen_admin').select('*').maybeSingle();
    if (data) this.vista.set(data);
  }

  private calcularSaludo(): string {
    const h = new Date().getHours();
    if (h >= 6 && h < 13) return 'Buen día';
    if (h >= 13 && h < 20) return 'Buenas tardes';
    return 'Buenas noches';
  }

  protected plural(n: number, palabra: string): string {
    return n === 1 ? `1 ${palabra}` : `${n} ${palabra}s`;
  }
}
