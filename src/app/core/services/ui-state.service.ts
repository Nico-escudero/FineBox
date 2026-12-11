import { Injectable, signal } from '@angular/core';

/** Estado global de la interfaz (secuencia de entrada). */
@Injectable({ providedIn: 'root' })
export class UiStateService {
  /** El loader empezó a abrirse: dispara la entrada del hero. */
  readonly ready = signal(false);
  /** El loader terminó y salió del DOM. */
  readonly loaderDone = signal(false);
}
