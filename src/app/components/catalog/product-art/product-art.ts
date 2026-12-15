import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Product, mascotaDe } from '../../../core/models/product.model';

/**
 * Foto del producto. Si no tiene foto real, muestra la mascota de FineBox
 * de su categoría. El host es la caja de la foto: el padre le da fondo,
 * margen y radio.
 */
@Component({
  selector: 'app-product-art',
  template: `
    @if (product().foto; as foto) {
      <img class="foto" [src]="foto" [alt]="alt()" width="600" height="600" loading="lazy" decoding="async" />
    } @else {
      <span class="stage">
        <img class="masc" [src]="mascota()" [alt]="alt()" width="560" height="500" loading="lazy" decoding="async" />
      </span>
    }
  `,
  styleUrl: './product-art.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductArt {
  readonly product = input.required<Product>();

  protected readonly alt = computed(() => `${this.product().marca} ${this.product().nombre}`);

  protected readonly mascota = computed(() => mascotaDe(this.product().categoria));
}
