import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PeekDirective } from '../../core/directives/peek.directive';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-payments-showroom',
  imports: [PeekDirective],
  templateUrl: './payments-showroom.html',
  styleUrl: './payments-showroom.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaymentsShowroom {
  protected readonly wa = inject(WhatsappService);

  protected readonly medios = [
    'Efectivo',
    'Transferencia',
    'Tarjeta de débito',
    'Tarjeta de crédito',
    'Mercado Pago',
  ];
}
