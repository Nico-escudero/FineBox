import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { Product, STOCK_LABEL, estadoDe } from '../../../core/models/product.model';
import { WhatsappService } from '../../../core/services/whatsapp.service';
import { ProductArt } from '../product-art/product-art';

@Component({
  selector: 'app-product-card',
  imports: [ProductArt],
  templateUrl: './product-card.html',
  styleUrl: './product-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductCard {
  private readonly wa = inject(WhatsappService);

  readonly product = input.required<Product>();
  /** Emite el botón que abrió el pop-up, para devolverle el foco al cerrar. */
  readonly open = output<HTMLElement>();

  protected readonly estado = computed(() => estadoDe(this.product()));
  protected readonly estadoLabel = computed(() => STOCK_LABEL[this.estado()]);
  protected readonly waLink = computed(() => this.wa.producto(this.product()));
}
