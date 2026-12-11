import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Product } from '../../../core/models/product.model';

type Silueta = 'bottle' | 'mist' | 'tube' | 'phone' | 'speaker' | 'laptop';

/**
 * Foto del producto. Mientras no haya foto real, dibuja una silueta CSS
 * según el tipo (frasco, body splash, crema, celular, parlante, notebook).
 * El host es la caja de la foto: el padre le da fondo, margen y radio.
 */
@Component({
  selector: 'app-product-art',
  template: `
    @if (product().foto; as foto) {
      <img [src]="foto" [alt]="alt()" width="600" height="600" loading="lazy" />
    } @else {
      <span class="stage" role="img" [attr.aria-label]="alt()"><i [class]="'k-' + silueta()"></i></span>
    }
  `,
  styleUrl: './product-art.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductArt {
  readonly product = input.required<Product>();

  protected readonly alt = computed(() => `${this.product().marca} ${this.product().nombre}`);

  protected readonly silueta = computed<Silueta>(() => {
    const p = this.product();
    switch (p.categoria) {
      case 'arabes':
      case 'disenador':
        return 'bottle';
      case 'vs':
        return /crema/i.test(p.tipo ?? p.nombre) ? 'tube' : 'mist';
      case 'celulares':
        return 'phone';
      case 'parlantes':
        return 'speaker';
      case 'computadoras':
        return 'laptop';
    }
  });
}
