import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { PeekDirective } from '../../core/directives/peek.directive';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-services',
  imports: [PeekDirective],
  templateUrl: './services.html',
  styleUrl: './services.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Services {
  protected readonly wa = inject(WhatsappService);
}
