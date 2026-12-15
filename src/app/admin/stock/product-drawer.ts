import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ScrollLockService } from '../../core/services/scroll-lock.service';
import { AdminStore, Motivo, ProductoAdmin, nombreCompleto } from '../shared/admin-store.service';
import { Icon } from '../shared/icon';
import { ProductForm } from '../shared/product-form/product-form';
import { ToastService } from '../shared/toast.service';

/** Panel lateral (hoja en mobile) para editar un producto desde Stock. */
@Component({
  selector: 'ad-product-drawer',
  imports: [ReactiveFormsModule, Icon, ProductForm],
  template: `
    <div class="drawer-bg" (click)="cerrar.emit()" aria-hidden="true"></div>
    <div class="drawer" role="dialog" aria-modal="true" [attr.aria-labelledby]="'dr-' + producto().id" #panel>
      <div class="drawer-hd">
        <h2 [id]="'dr-' + producto().id">{{ nombre(producto()) }}</h2>
        <button type="button" class="ico-btn" aria-label="Cerrar panel" (click)="cerrar.emit()" #closeBtn>
          <ad-icon name="cerrar" />
        </button>
      </div>

      <div class="drawer-bd">
        <!-- Registrar movimiento -->
        <form class="panel mov" [formGroup]="mov" (ngSubmit)="registrar()" novalidate>
          <div class="fsec">
            <h3>
              Registrar movimiento
              <span class="h3-hint">Stock actual: <b class="num">{{ producto().stock }}</b></span>
            </h3>
            <div class="fl">
              <label for="mov-cant">Cantidad</label>
              <input
                id="mov-cant"
                class="inp num"
                formControlName="cantidad"
                inputmode="numeric"
                placeholder="Ej.: 3"
                autocomplete="off"
                [class.err]="movError()"
                [attr.aria-invalid]="!!movError()"
                aria-describedby="mov-help"
              />
            </div>
            <div class="fl">
              <label for="mov-motivo">Motivo</label>
              <select id="mov-motivo" class="sel" formControlName="motivo">
                <option value="venta">Venta (resta)</option>
                <option value="reposicion">Reposición (suma)</option>
                <option value="ajuste">Ajuste (+ o −)</option>
              </select>
            </div>
            <div class="fl full-m">
              <label for="mov-nota">Nota</label>
              <input id="mov-nota" class="inp" formControlName="nota" placeholder="Opcional: cliente, factura…" autocomplete="off" />
            </div>
            <span class="errmsg full" id="mov-help" [style.color]="movError() ? null : 'var(--mut)'" style="font-weight: 500">
              {{ movError() ?? 'En ajuste usá un número negativo para restar (ej.: −2).' }}
            </span>
            <div class="mov-act">
              <button type="submit" class="btn b-ink" [disabled]="registrando()">
                {{ registrando() ? 'Guardando…' : 'Registrar movimiento' }}
              </button>
            </div>
          </div>
        </form>

        <!-- Ficha completa: plegada para que el panel no sea eterno -->
        <details class="panel desp" (toggle)="$any($event.target).open && fichaCargada.set(true)">
          <summary>
            <span>
              <b>Ficha del producto</b>
              <small>Datos, foto, ficha técnica, costo y visibilidad</small>
            </span>
            <ad-icon name="der" class="desp-ico" />
          </summary>
          <!-- Se crea al abrirla la primera vez; cerrarla no pierde lo escrito. -->
          @if (fichaCargada()) {
            <ad-product-form [producto]="producto()" [compacto]="true" />
          }
        </details>

        <!-- Eliminar -->
        @if (!confirmando()) {
          <div class="panel peligro">
            <p>Eliminar borra el producto, su costo, sus fotos y su historial de stock.</p>
            <button type="button" class="btn b-bad" (click)="confirmando.set(true)">
              <ad-icon name="basura" />
              Eliminar producto
            </button>
          </div>
        } @else {
          <div class="panel peligro confirmar" role="alertdialog" aria-labelledby="conf-txt">
            <p id="conf-txt">¿Seguro que querés eliminar <b>“{{ nombre(producto()) }}”</b>? No se puede deshacer.</p>
            <button type="button" class="btn b-line" (click)="confirmando.set(false)">Cancelar</button>
            <button type="button" class="btn b-bad-solid" [disabled]="eliminando()" (click)="eliminar()">
              {{ eliminando() ? 'Eliminando…' : 'Sí, eliminar' }}
            </button>
          </div>
        }
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar.emit()' },
})
export class ProductDrawer {
  private readonly store = inject(AdminStore);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly scrollLock = inject(ScrollLockService);
  private readonly toast = inject(ToastService);

  readonly producto = input.required<ProductoAdmin>();
  readonly cerrar = output<void>();

  private readonly closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  protected readonly nombre = nombreCompleto;
  protected readonly confirmando = signal(false);
  protected readonly fichaCargada = signal(false);
  protected readonly eliminando = signal(false);
  protected readonly registrando = signal(false);
  protected readonly movError = signal<string | null>(null);

  protected readonly mov = this.fb.group({
    cantidad: ['', Validators.required],
    motivo: this.fb.control<Exclude<Motivo, 'carga_inicial'>>('venta'),
    nota: ['', Validators.maxLength(200)],
  });

  constructor() {
    const anterior = document.activeElement as HTMLElement | null;
    this.scrollLock.lock();
    afterNextRender(() => this.closeBtn().nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      this.scrollLock.unlock();
      anterior?.focus?.({ preventScroll: true });
    });
    // Foco atrapado dentro del panel.
    afterNextRender(() => {
      this.panel().nativeElement.addEventListener('keydown', (e: KeyboardEvent) => {
        if (e.key !== 'Tab') return;
        const foco = this.panel().nativeElement.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]):not([type="file"]), select, textarea, a[href], label.btn',
        );
        if (!foco.length) return;
        const primero = foco[0];
        const ultimo = foco[foco.length - 1];
        if (e.shiftKey && document.activeElement === primero) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      });
    });
  }

  protected async registrar(): Promise<void> {
    this.movError.set(null);
    const { cantidad, motivo, nota } = this.mov.getRawValue();
    const n = Number(cantidad.trim().replace('−', '-'));
    if (!Number.isInteger(n) || n === 0) {
      this.movError.set('Poné un número entero distinto de 0.');
      return;
    }
    if (motivo !== 'ajuste' && n < 0) {
      this.movError.set('Poné la cantidad en positivo: el motivo ya dice si suma o resta.');
      return;
    }
    const delta = motivo === 'venta' ? -n : n;
    if (this.producto().stock + delta < 0) {
      this.movError.set(`No alcanza: hay ${this.producto().stock} en stock.`);
      return;
    }
    this.registrando.set(true);
    const ok = await this.store.moverStock(this.producto().id, delta, motivo, nota);
    this.registrando.set(false);
    if (ok) {
      this.toast.ok(`Movimiento registrado: ${delta > 0 ? '+' : ''}${delta} · quedan ${this.producto().stock}`);
      this.mov.reset({ cantidad: '', motivo, nota: '' });
    }
  }

  protected async eliminar(): Promise<void> {
    this.eliminando.set(true);
    const ok = await this.store.eliminarProducto(this.producto().id);
    this.eliminando.set(false);
    if (ok) this.cerrar.emit();
  }
}
