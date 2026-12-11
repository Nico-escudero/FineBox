import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-footer',
  templateUrl: './footer.html',
  styleUrl: './footer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Footer {
  protected readonly wa = inject(WhatsappService);
}
