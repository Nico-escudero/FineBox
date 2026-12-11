import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FiltroCategoria } from '../../core/models/product.model';
import { CatalogFilterService } from '../../core/services/catalog-filter.service';

interface CategoriaCard {
  filtro: FiltroCategoria;
  clase: string;
  titulo: string;
  sub: string;
  mascota: string;
  alto: number;
  cta: string;
}

@Component({
  selector: 'app-categories',
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Categories {
  private readonly filtros = inject(CatalogFilterService);
  private readonly fine =
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  protected readonly cards: CategoriaCard[] = [
    {
      filtro: 'arabes',
      clase: 'cat-ar',
      titulo: 'Perfumes árabes',
      sub: 'Lattafa, Rasasi, Armaf, Al Haramain, French Avenue',
      mascota: 'mascota-perfumes-arabes',
      alto: 553,
      cta: 'Ver perfumes',
    },
    {
      filtro: 'disenador',
      clase: 'cat-di',
      titulo: 'Perfumes de diseñador',
      sub: 'Dior, Paco Rabanne, Jean Paul Gaultier, Montale',
      mascota: 'mascota-perfumes-disenador',
      alto: 485,
      cta: 'Ver perfumes',
    },
    {
      filtro: 'vs',
      clase: 'cat-vs',
      titulo: "Victoria's Secret",
      sub: 'Body splash, cremas y kits de regalo',
      mascota: 'mascota-victorias-secret',
      alto: 555,
      cta: 'Ver productos',
    },
    {
      filtro: 'tecnologia',
      clase: 'cat-te',
      titulo: 'Tecnología',
      sub: 'iPhone, parlantes JBL y computadoras',
      mascota: 'mascota-tecnologia',
      alto: 493,
      cta: 'Ver tecnología',
    },
  ];

  protected elegir(f: FiltroCategoria): void {
    this.filtros.setCategoria(f);
  }

  /** Inclinación 3D hacia el mouse (hasta ~9°). */
  protected tilt(e: PointerEvent): void {
    if (!this.fine || e.pointerType !== 'mouse') return;
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.setProperty('--ry', `${(x * 18).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-y * 18).toFixed(2)}deg`);
  }

  protected reset(e: PointerEvent): void {
    const el = e.currentTarget as HTMLElement;
    el.style.removeProperty('--rx');
    el.style.removeProperty('--ry');
  }
}
