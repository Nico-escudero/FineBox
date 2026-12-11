import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  Categoria,
  FICHA_CLAVES,
  GENERO_LABEL,
  Product,
  STOCK_LABEL,
  stockEstado,
} from '../../../core/models/product.model';
import { ScrollLockService } from '../../../core/services/scroll-lock.service';
import { WhatsappService } from '../../../core/services/whatsapp.service';
import { ProductArt } from '../product-art/product-art';

const DESCRIPCION_BASE: Record<Categoria, string> = {
  arabes:
    'Perfume árabe original, traído del exterior. Consultanos presentaciones disponibles y precio por menor o por mayor.',
  disenador:
    'Perfume de diseñador original, traído del exterior. Consultanos presentaciones disponibles y precio por menor o por mayor.',
  vs: "Producto original de Victoria's Secret, traído del exterior. Para vos o para regalar.",
  celulares: 'iPhone original. Te confirmamos capacidad, color y condición por WhatsApp.',
  parlantes: 'Parlante JBL original. Te confirmamos color y disponibilidad por WhatsApp.',
  computadoras: 'Te confirmamos especificaciones y disponibilidad por WhatsApp.',
};

const CLOSE_MS = 200;

interface FilaFicha {
  clave: string;
  valor: string | null;
}

@Component({
  selector: 'app-product-modal',
  imports: [ProductArt],
  templateUrl: './product-modal.html',
  styleUrl: './product-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKey($event)' },
})
export class ProductModal {
  private readonly wa = inject(WhatsappService);
  private readonly scrollLock = inject(ScrollLockService);

  readonly product = input.required<Product>();
  readonly closed = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly closeBtn = viewChild.required<ElementRef<HTMLButtonElement>>('closeBtn');

  protected readonly closing = signal(false);

  protected readonly estado = computed(() => stockEstado(this.product().stock));
  protected readonly estadoLabel = computed(() => STOCK_LABEL[this.estado()]);
  protected readonly waLink = computed(() => this.wa.productoInfo(this.product()));
  protected readonly descripcion = computed(
    () => this.product().descripcion ?? DESCRIPCION_BASE[this.product().categoria],
  );

  protected readonly ficha = computed<FilaFicha[]>(() => {
    const p = this.product();
    return FICHA_CLAVES[p.categoria].map((clave) => {
      let valor = p.ficha?.[clave]?.trim() || null;
      if (!valor && clave === 'Género' && p.genero) valor = GENERO_LABEL[p.genero];
      if (!valor && clave === 'Tipo' && p.tipo) valor = p.tipo;
      return { clave, valor };
    });
  });

  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    this.scrollLock.lock();
    afterNextRender(() => this.closeBtn().nativeElement.focus());
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      this.scrollLock.unlock();
    });
  }

  close(): void {
    if (this.closing()) return;
    this.closing.set(true);
    this.timer = setTimeout(() => this.closed.emit(), CLOSE_MS);
  }

  protected onKey(e: KeyboardEvent): void {
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
      return;
    }
    if (e.key !== 'Tab') return;

    // Trampa de foco dentro del diálogo.
    const focusables = Array.from(
      this.panel().nativeElement.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    );
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !this.panel().nativeElement.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }
}
