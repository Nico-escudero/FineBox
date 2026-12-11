import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { PeekDirective } from '../../core/directives/peek.directive';
import { WhatsappService } from '../../core/services/whatsapp.service';

const OTRO = 'Otro modelo';

@Component({
  selector: 'app-plan-canje',
  imports: [PeekDirective],
  templateUrl: './plan-canje.html',
  styleUrl: './plan-canje.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlanCanje {
  private readonly wa = inject(WhatsappService);

  protected readonly opciones = {
    modelo: ['iPhone 12', 'iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone 15 Pro', OTRO],
    bateria: ['Más de 90%', 'Entre 80% y 89%', 'Menos de 80%'],
    almacenamiento: ['64 GB', '128 GB', '256 GB', '512 GB', '1 TB'],
    deseado: ['iPhone 16', 'iPhone 16 Pro', 'iPhone 16 Pro Max', 'Todavía no sé'],
  };

  protected readonly pasos = [
    { titulo: 'Contanos qué equipo tenés', texto: 'Modelo, capacidad y estado de la batería.' },
    {
      titulo: 'Te pasamos la cotización',
      texto: 'Revisamos el equipo y te decimos cuánto lo tomamos.',
    },
    { titulo: 'Te llevás el nuevo', texto: 'Pagás la diferencia y salís con tu iPhone.' },
  ];

  protected readonly modelo = signal('iPhone 13');
  protected readonly bateria = signal('Más de 90%');
  protected readonly almacenamiento = signal('128 GB');
  protected readonly deseado = signal('iPhone 16');
  protected readonly detalles = signal('');

  protected readonly link = computed(() =>
    this.wa.canje({
      modelo: this.modelo() === OTRO ? 'iPhone de otro modelo' : this.modelo(),
      almacenamiento: this.almacenamiento(),
      bateria: this.bateria(),
      detalles: this.detalles(),
      deseado: this.deseado(),
    }),
  );

  protected val(e: Event): string {
    return (e.target as HTMLSelectElement | HTMLTextAreaElement).value;
  }
}
