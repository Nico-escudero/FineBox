import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { mascotaDe, pesos } from '../../core/models/product.model';
import { CartItem, CartService, maximoDe } from '../../core/services/cart.service';
import { ScrollLockService } from '../../core/services/scroll-lock.service';
import { WhatsappService } from '../../core/services/whatsapp.service';

const CLOSE_MS = 220;

/** Panel lateral del carrito. El pedido se manda armado por WhatsApp. */
@Component({
  selector: 'app-cart',
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'cerrar()' },
})
export class Cart {
  protected readonly cart = inject(CartService);
  private readonly wa = inject(WhatsappService);
  private readonly scrollLock = inject(ScrollLockService);

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly closeBtn = viewChild<ElementRef<HTMLButtonElement>>('closeBtn');

  protected readonly pesos = pesos;
  protected readonly mascota = mascotaDe;
  protected readonly maximo = maximoDe;
  /** Visible en pantalla (incluye la animación de salida). */
  protected readonly montado = signal(false);
  protected readonly saliendo = signal(false);
  protected readonly confirmandoVaciar = signal(false);

  protected readonly pedidoLink = computed(() => this.wa.pedido(this.cart.items()));

  private anterior: HTMLElement | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    effect(() => {
      const abierto = this.cart.abierto();
      untracked(() => (abierto ? this.mostrar() : this.ocultar()));
    });
  }

  private mostrar(): void {
    clearTimeout(this.timer);
    if (this.montado() && !this.saliendo()) return;
    this.anterior = document.activeElement as HTMLElement | null;
    if (!this.montado()) this.scrollLock.lock();
    this.saliendo.set(false);
    this.montado.set(true);
    setTimeout(() => this.closeBtn()?.nativeElement.focus());
  }

  private ocultar(): void {
    if (!this.montado() || this.saliendo()) return;
    this.saliendo.set(true);
    this.confirmandoVaciar.set(false);
    this.timer = setTimeout(() => {
      this.montado.set(false);
      this.saliendo.set(false);
      this.scrollLock.unlock();
      this.anterior?.focus?.({ preventScroll: true });
    }, CLOSE_MS);
  }

  cerrar(): void {
    this.cart.abierto.set(false);
    this.cart.aviso.set(null);
  }

  protected menos(i: CartItem): void {
    if (i.cantidad <= 1) this.cart.quitar(i.id);
    else this.cart.cambiar(i.id, i.cantidad - 1);
  }

  protected mas(i: CartItem): void {
    this.cart.cambiar(i.id, i.cantidad + 1);
  }

  protected vaciar(): void {
    this.cart.vaciar();
    this.confirmandoVaciar.set(false);
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key !== 'Tab') return;
    const el = this.panel()?.nativeElement;
    if (!el) return;
    const foco = Array.from(el.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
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
  }
}
