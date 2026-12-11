import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FiltroGenero, Product } from '../../core/models/product.model';
import { CHIPS, CatalogFilterService } from '../../core/services/catalog-filter.service';
import { ProductsService } from '../../core/services/products.service';
import { WhatsappService } from '../../core/services/whatsapp.service';
import { ProductCard } from './product-card/product-card';
import { ProductModal } from './product-modal/product-modal';

@Component({
  selector: 'app-catalog',
  imports: [ProductCard, ProductModal],
  templateUrl: './catalog.html',
  styleUrl: './catalog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Catalog {
  protected readonly f = inject(CatalogFilterService);
  protected readonly productsService = inject(ProductsService);
  private readonly wa = inject(WhatsappService);

  protected readonly chips = CHIPS;
  protected readonly skeletons = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly waGeneral = this.wa.general();
  protected readonly generos: { id: FiltroGenero; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'femenino', label: 'Femenino' },
    { id: 'masculino', label: 'Masculino' },
    { id: 'unisex', label: 'Unisex' },
  ];

  protected readonly selected = signal<Product | null>(null);
  private trigger: HTMLElement | null = null;

  protected readonly total = computed(() => this.f.filtrados().length);

  protected readonly vacio = computed(() => {
    const cat = this.f.categoria();
    const q = this.f.query().trim();
    if (cat === 'computadoras' && !q) {
      return {
        titulo: 'Computadoras: todavía no las cargamos.',
        texto:
          'Traemos notebooks y MacBook a pedido. Escribinos qué modelo buscás y te pasamos opciones y precio.',
        link: this.wa.link('Hola FineBox! Quería consultar por notebooks y MacBook a pedido.'),
      };
    }
    return {
      titulo: q ? `No encontramos “${q}”.` : `No hay productos en ${this.f.categoriaLabel()}.`,
      texto: 'Preguntanos por WhatsApp: muchas cosas las conseguimos a pedido.',
      link: this.wa.general(),
    };
  });

  constructor() {
    void this.productsService.load();
  }

  protected onSearch(e: Event): void {
    this.f.setQuery((e.target as HTMLInputElement).value);
  }

  protected onStock(e: Event): void {
    this.f.setSoloStock((e.target as HTMLInputElement).checked);
  }

  protected openProduct(p: Product, trigger: HTMLElement): void {
    this.trigger = trigger;
    this.selected.set(p);
  }

  protected closeProduct(): void {
    this.selected.set(null);
    // El foco vuelve a la tarjeta que abrió el pop-up.
    this.trigger?.focus({ preventScroll: true });
    this.trigger = null;
  }

  protected plural(n: number): string {
    return n === 1 ? '1 producto' : `${n} productos`;
  }
}
