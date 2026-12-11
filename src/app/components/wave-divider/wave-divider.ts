import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Cuatro formas distintas de onda. El relleno es el color de la sección que sigue. */
const SHAPES = [
  'M0 40 C240 80 480 0 720 30 C960 60 1200 10 1440 36 V76 H0 Z',
  'M0 22 C320 72 560 72 860 30 C1100 0 1280 18 1440 50 V76 H0 Z',
  'M0 50 Q180 8 360 38 T720 40 T1080 34 T1440 26 V76 H0 Z',
  'M0 30 C200 0 380 70 640 50 C900 30 1080 76 1440 18 V76 H0 Z',
] as const;

@Component({
  selector: 'app-wave-divider',
  template: `
    <svg viewBox="0 0 1440 76" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path [attr.d]="d()" [attr.fill]="to()" />
    </svg>
  `,
  styleUrl: './wave-divider.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.background]': 'from()', 'aria-hidden': 'true' },
})
export class WaveDivider {
  /** Color de la sección de arriba. */
  readonly from = input.required<string>();
  /** Color de la sección de abajo. */
  readonly to = input.required<string>();
  /** Forma 1 a 4. */
  readonly shape = input<1 | 2 | 3 | 4>(1);

  protected readonly d = computed(() => SHAPES[this.shape() - 1]);
}
