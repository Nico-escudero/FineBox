import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { UiStateService } from '../../core/services/ui-state.service';
import { WhatsappService } from '../../core/services/whatsapp.service';

const PRIMERA = 7000; // primer globito, desde que carga la página
const VISIBLE = 3500; // cuánto queda visible
const CADA = 18000; // cada cuánto vuelve

/** Acceso fijo a WhatsApp: la mascota asoma desde el borde inferior. */
@Component({
  selector: 'app-whatsapp-helper',
  templateUrl: './whatsapp-helper.html',
  styleUrl: './whatsapp-helper.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WhatsappHelper {
  protected readonly ui = inject(UiStateService);
  protected readonly wa = inject(WhatsappService);
  protected readonly talk = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    let interval: ReturnType<typeof setInterval> | undefined;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const decir = () => {
      this.talk.set(true);
      timeouts.push(setTimeout(() => this.talk.set(false), VISIBLE));
    };

    afterNextRender(() => {
      timeouts.push(
        setTimeout(() => {
          decir();
          interval = setInterval(decir, CADA);
        }, PRIMERA),
      );
    });

    destroyRef.onDestroy(() => {
      timeouts.forEach(clearTimeout);
      clearInterval(interval);
    });
  }
}
