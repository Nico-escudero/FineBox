import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { CASAS, Casa, DolarService } from '../shared/dolar.service';
import { Icon } from '../shared/icon';
import { formato } from '../shared/precios';

const ROTAR_MS = 7000;
const HORA = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit' });

/** Tarjeta "TC Dólar" de la barra lateral: rota entre Blue, Oficial y Cripto. */
@Component({
  selector: 'ad-dolar-card',
  imports: [Icon],
  template: `
    <section
      class="dl"
      aria-label="Cotización del dólar"
      (mouseenter)="pausa.set(true)"
      (mouseleave)="pausa.set(false)"
      (focusin)="pausa.set(true)"
      (focusout)="pausa.set(false)"
    >
      <header class="dl-hd">
        <i class="dl-dot" [class.off]="dolar.error()" aria-hidden="true"></i>
        <b>TC Dólar</b>
        <span class="dl-casa">{{ etiqueta() }}</span>
        <button
          type="button"
          class="dl-ref"
          [class.gira]="dolar.cargando()"
          [disabled]="dolar.cargando()"
          (click)="dolar.actualizar()"
          aria-label="Actualizar cotización"
          title="Actualizar"
        >
          <ad-icon name="refrescar" />
        </button>
      </header>

      @if (actual(); as c) {
        @for (x of [c]; track x.casa) {
          <div class="dl-vals">
            <div>
              <span>Compra</span>
              <b class="num">{{ plata(x.compra) }}</b>
            </div>
            <div>
              <span>Venta</span>
              <b class="num">{{ plata(x.venta) }}</b>
            </div>
          </div>
        }
      } @else if (dolar.error()) {
        <p class="dl-msg">Sin conexión con DolarApi. Los precios usan el último dólar guardado.</p>
      } @else {
        <p class="dl-msg">Cargando cotización…</p>
      }

      <footer class="dl-ft">
        <div class="dl-tabs" role="group" aria-label="Elegir cotización">
          @for (k of casas; track k.id) {
            <button type="button" [class.on]="casa() === k.id" [attr.aria-pressed]="casa() === k.id" (click)="elegir(k.id)">
              {{ k.label }}
            </button>
          }
        </div>
        @if (hora(); as h) {
          <span class="dl-hora num" [title]="dolar.error() ? 'Último dato: ' + h : 'Actualizado ' + h">{{ h }}</span>
        }
      </footer>

      <!-- Lectores de pantalla: solo el dólar de los precios, sin anunciar cada rotación. -->
      @if (dolar.blue(); as b) {
        <span class="sr">Dólar blue: compra {{ plata(b.compra) }}, venta {{ plata(b.venta) }}. Los precios usan el blue venta.</span>
      }
    </section>
  `,
  styles: `
    :host {
      display: block;
      margin-top: auto;
      padding-top: 12px;
    }
    @media (max-width: 820px) {
      :host {
        display: none;
      }
    }
    .dl {
      background: #1a1714;
      border: 1px solid #2a2622;
      border-radius: 16px;
      padding: 12px 14px 10px;
      color: #f3eee6;
    }
    .dl-hd {
      display: flex;
      align-items: center;
      gap: 7px;
      font-size: 12px;

      b {
        font-family: 'Archivo', sans-serif;
        font-stretch: 80%;
        font-weight: 800;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        font-size: 13px;
      }
    }
    .dl-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #3ccf7a;
      box-shadow: 0 0 0 3px rgba(60, 207, 122, 0.18);
      flex: none;

      &.off {
        background: #c9c0b5;
        box-shadow: none;
      }
    }
    .dl-casa {
      color: #c4b9ac;
      font-weight: 600;
    }
    .dl-ref {
      margin-left: auto;
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      margin-right: -6px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: #c4b9ac;
      cursor: pointer;
      transition:
        background-color 160ms ease,
        color 160ms ease;

      &:hover:not(:disabled) {
        background: #2a2622;
        color: #f3eee6;
      }
      &:disabled {
        cursor: default;
      }
      ad-icon {
        width: 16px;
        height: 16px;
      }
      &.gira ad-icon {
        animation: gira 900ms linear infinite;
      }
    }
    .dl-vals {
      display: grid;
      grid-template-columns: 1fr 1fr;
      margin: 10px 0 12px;
      animation: entra 360ms cubic-bezier(0.23, 1, 0.32, 1);

      div {
        min-width: 0;
      }
      div + div {
        padding-left: 12px;
        border-left: 1px solid #2a2622;
      }
      span {
        display: block;
        font-size: 12px;
        color: #c4b9ac;
        margin-bottom: 2px;
      }
      b {
        display: block;
        font-family: 'Archivo', sans-serif;
        font-stretch: 85%;
        font-weight: 800;
        font-size: 21px;
        line-height: 1.05;
        white-space: nowrap;
      }
    }
    .dl-msg {
      margin: 10px 0 12px;
      font-size: 12px;
      color: #c4b9ac;
      line-height: 1.4;
    }
    .dl-ft {
      display: flex;
      align-items: center;
      gap: 6px;
      padding-top: 8px;
      border-top: 1px solid #2a2622;
    }
    .dl-tabs {
      display: flex;
      gap: 2px;

      button {
        height: 26px;
        padding: 0 7px;
        border: 0;
        border-radius: 7px;
        background: transparent;
        font: inherit;
        font-size: 11px;
        font-weight: 700;
        color: #a39889;
        cursor: pointer;
        transition:
          background-color 160ms ease,
          color 160ms ease;
      }
      button:hover {
        color: #f3eee6;
      }
      button.on {
        background: #f3eee6;
        color: #140c03;
      }
    }
    .dl-hora {
      margin-left: auto;
      font-size: 11px;
      color: #a39889;
    }
    @keyframes entra {
      from {
        opacity: 0;
        transform: translateY(4px);
      }
    }
    @keyframes gira {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dl-vals,
      .dl-ref.gira ad-icon {
        animation: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DolarCard {
  protected readonly dolar = inject(DolarService);
  protected readonly casas = CASAS;
  protected readonly casa = signal<Casa>('blue');
  protected readonly pausa = signal(false);

  protected readonly actual = computed(() => this.dolar.cotizaciones()[this.casa()] ?? null);
  protected readonly etiqueta = computed(() => CASAS.find((c) => c.id === this.casa())?.label ?? '');
  protected readonly hora = computed(() => {
    const c = this.actual()?.fecha ?? this.dolar.consultado();
    return c ? HORA.format(c) : null;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    this.dolar.iniciar(destroyRef);
    const t = setInterval(() => {
      if (this.pausa() || document.visibilityState !== 'visible') return;
      const disponibles = CASAS.filter((c) => this.dolar.cotizaciones()[c.id]);
      if (disponibles.length < 2) return;
      const i = disponibles.findIndex((c) => c.id === this.casa());
      this.casa.set(disponibles[(i + 1) % disponibles.length].id);
    }, ROTAR_MS);
    destroyRef.onDestroy(() => clearInterval(t));
  }

  protected elegir(c: Casa): void {
    this.casa.set(c);
  }

  /** Redondeado: en la tarjeta no entran decimales (cripto viene con centavos). */
  protected plata(n: number): string {
    return formato.ars(Math.round(n)).replace('$', '$ ');
  }
}
