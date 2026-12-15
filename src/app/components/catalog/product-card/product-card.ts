import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { Product, STOCK_LABEL, estadoDe, pesos } from '../../../core/models/product.model';
import { CartService, maximoDe } from '../../../core/services/cart.service';
import { ProductArt } from '../product-art/product-art';

@Component({
  selector: 'app-product-card',
  imports: [ProductArt],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  readonly product = input.required<Product>();
  /** Emite el botón que abrió el pop-up, para devolverle el foco al cerrar. */
  readonly open = output<HTMLElement>();

  protected readonly estado = computed(() => estadoDe(this.product()));
  protected readonly estadoLabel = computed(() => STOCK_LABEL[this.estado()]);
  protected readonly precio = computed(() => {
    const n = this.product().precio;
    return n === undefined ? null : pesos(n);
  });

  private readonly cart = inject(CartService);
  protected readonly sinStock = computed(() => maximoDe(this.product()) === 0);
  /** Ya tiene en el carrito todas las unidades que hay. */
  protected readonly completo = computed(() => !this.sinStock() && this.cart.disponiblePara(this.product()) === 0);
  /** "Agregado" durante un momento después de tocar el botón. */
  protected readonly agregado = signal(false);
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected agregar(): void {
    if (!this.cart.agregar(this.product())) return;
    this.agregado.set(true);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.agregado.set(false), 1400);
  }
}
