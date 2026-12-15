import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { CartService } from '../../core/services/cart.service';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  styleUrl: './header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'close()' },
})
export class Header {
  protected readonly wa = inject(WhatsappService);
  protected readonly open = signal(false);
  protected readonly cart = inject(CartService);
  /** Saltito del botón del carrito cuando se agrega algo. */
  protected readonly bump = signal(false);

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let primero = true;
    effect(() => {
      this.cart.pulso();
      if (primero) {
        primero = false;
        return;
      }
      untracked(() => {
        this.bump.set(false);
        clearTimeout(timer);
        // Un frame después, para que la animación arranque de nuevo.
        requestAnimationFrame(() => this.bump.set(true));
        timer = setTimeout(() => this.bump.set(false), 500);
      });
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected abrirCarrito(): void {
    this.close();
    this.cart.abierto.set(true);
  }

  protected readonly links = [
    { href: '#catalogo', label: 'Catálogo' },
    { href: '#plan-canje', label: 'Plan Canje' },
    { href: '#mayoristas', label: 'Mayoristas' },
    { href: '#showroom', label: 'Showroom' },
  ];

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }
}
