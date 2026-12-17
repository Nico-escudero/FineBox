import { ChangeDetectionStrategy, Component, ElementRef, effect, inject, viewChild } from '@angular/core';
import { ConfirmService } from './confirm.service';
import { Icon } from './icon';

/** Diálogo modal que muestra los pedidos de ConfirmService. Va una sola vez en el shell. */
@Component({
  selector: 'ad-confirm-dialog',
  imports: [Icon],
  template: `
    <dialog
      #dlg
      class="cf"
      aria-labelledby="cf-tit"
      [attr.aria-describedby]="c.pedido()?.texto ? 'cf-txt' : null"
      (cancel)="$event.preventDefault(); c.responder(false)"
      (click)="fondo($event)"
    >
      @if (c.pedido(); as p) {
        <div class="cf-box">
          <span class="cf-ico" [class.bad]="p.peligro" aria-hidden="true">
            <ad-icon [name]="p.peligro ? 'basura' : 'alerta'" />
          </span>
          <h2 id="cf-tit">{{ p.titulo }}</h2>
          @if (p.texto) {
            <p id="cf-txt">{{ p.texto }}</p>
          }
          <div class="cf-act">
            <button type="button" class="btn b-line" (click)="c.responder(false)" autofocus>{{ p.cancelar }}</button>
            <button type="button" class="btn" [class.b-bad-solid]="p.peligro" [class.b-ink]="!p.peligro" (click)="c.responder(true)">
              {{ p.aceptar }}
            </button>
          </div>
        </div>
      }
    </dialog>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  protected readonly c = inject(ConfirmService);
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  constructor() {
    effect(() => {
      const d = this.dlg().nativeElement;
      if (this.c.pedido()) {
        if (!d.open) d.showModal();
      } else if (d.open) {
        d.close();
      }
    });
  }

  /** Click en el fondo (fuera de la caja) cancela. */
  protected fondo(e: MouseEvent): void {
    if (e.target === this.dlg().nativeElement) this.c.responder(false);
  }
}
