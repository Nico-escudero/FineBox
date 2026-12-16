import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { ScrollLockService } from '../../core/services/scroll-lock.service';
import { UiStateService } from '../../core/services/ui-state.service';

/** Tiempos de la secuencia (ms). Total ≈ 3,7 s. */
const T_OUT = 2700; // empieza la salida (blur + fundido, después se abren las mitades)
const T_READY = 2950; // el hero arranca su entrada mientras se abren las mitades
const T_DONE = 3800; // el loader sale del DOM

@Component({
  selector: 'app-loader',
  templateUrl: './loader.html',
  styleUrl: './loader.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loader {
  private readonly ui = inject(UiStateService);
  private readonly scrollLock = inject(ScrollLockService);

  protected readonly out = signal(false);
  protected readonly done = this.ui.loaderDone;

  protected readonly mascotas = [
    'mascota-hero-mundo',
    'mascota-perfumes-arabes',
    'mascota-perfumes-disenador',
    'mascota-victorias-secret',
    'mascota-tecnologia',
    'mascota-whatsapp-plan-canje',
    'mascota-importados',
    'mascota-mayorista',
    'mascota-medios-de-pago',
    'mascota-showroom',
  ];

  protected readonly palabras = [
    'Perfumes árabes',
    "Victoria's Secret",
    'iPhone',
    'JBL',
    'Perfumes de diseñador',
    'Body splash',
    'Plan Canje',
    'Mayorista',
    'Originales',
    'Envíos',
  ];

  private readonly cinta2Base = [
    'Importados',
    '100% originales',
    'Minorista',
    'Mayorista',
    'Envíos a todo el país',
    'Plan Canje',
  ];

  /** Repetida 3 veces: una sola vuelta (~1600px) no cubre el ancho de la cinta (130vw). */
  protected readonly cinta2 = [0, 1, 2].flatMap(() => this.cinta2Base);

  /** Las dos copias permiten un marquee sin cortes. */
  protected readonly copias = [0, 1];

  constructor() {
    const destroyRef = inject(DestroyRef);
    const timers: ReturnType<typeof setTimeout>[] = [];

    afterNextRender(() => {
      this.scrollLock.lock();
      timers.push(
        setTimeout(() => this.out.set(true), T_OUT),
        setTimeout(() => this.ui.ready.set(true), T_READY),
        setTimeout(() => {
          this.ui.loaderDone.set(true);
          this.scrollLock.unlock();
        }, T_DONE),
      );
    });

    destroyRef.onDestroy(() => timers.forEach(clearTimeout));
  }
}
