import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { WhatsappService } from '../../core/services/whatsapp.service';

@Component({
  selector: 'app-header',
  templateUrl: './header.html',
  styleUrl: './header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'close()' },
})
export class Header {
  protected readonly wa = inject(WhatsappService);
  protected readonly open = signal(false);

  protected readonly links = [
    { href: '#catalogo', label: 'Catálogo' },
    { href: '#plan-canje', label: 'Plan Canje' },
    { href: '#mayoristas', label: 'Mayoristas' },
    { href: '#showroom', label: 'Showroom' },
  ];

  toggle(): void {
    this.open.update((v) => !v);
  }

  close(): void {
    this.open.set(false);
  }
}
