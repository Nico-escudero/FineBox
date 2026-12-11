import { ChangeDetectionStrategy, Component, ViewEncapsulation } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/**
 * Raíz de /admin. Carga los estilos del panel (sin encapsulación, todo anidado
 * en .ad) una sola vez para el login y el panel, dentro del chunk lazy.
 */
@Component({
  selector: 'ad-root',
  imports: [RouterOutlet],
  template: '<router-outlet />',
  styleUrl: './shell/admin.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminRoot {}
