import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  tipo: 'ok' | 'error';
  texto: string;
}

/** Avisos cortos de éxito y error del panel. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private seq = 0;
  readonly toasts = signal<Toast[]>([]);

  ok(texto: string): void {
    this.push('ok', texto, 3200);
  }

  error(texto: string): void {
    this.push('error', texto, 6000);
  }

  cerrar(id: number): void {
    this.toasts.update((l) => l.filter((t) => t.id !== id));
  }

  private push(tipo: Toast['tipo'], texto: string, ms: number): void {
    const id = ++this.seq;
    // Máximo 3 a la vista.
    this.toasts.update((l) => [...l.slice(-2), { id, tipo, texto }]);
    setTimeout(() => this.cerrar(id), ms);
  }
}
