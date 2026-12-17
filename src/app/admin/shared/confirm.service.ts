import { Injectable, signal } from '@angular/core';

export interface ConfirmOpciones {
  titulo: string;
  texto?: string;
  /** Texto del botón que confirma. */
  aceptar?: string;
  cancelar?: string;
  /** Acción destructiva: botón rojo. Por defecto true. */
  peligro?: boolean;
}

interface Pedido extends Required<ConfirmOpciones> {
  resolver: (ok: boolean) => void;
}

/**
 * Pop-up de confirmación del panel. Se usa con `await confirm.pedir({...})`:
 * devuelve true si la dueña acepta. El diálogo vive en el shell del admin.
 */
@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly pedido = signal<Pedido | null>(null);

  pedir(o: ConfirmOpciones): Promise<boolean> {
    // Si había uno abierto, se toma como cancelado.
    this.pedido()?.resolver(false);
    return new Promise<boolean>((resolver) => {
      this.pedido.set({
        texto: '',
        aceptar: 'Sí, eliminar',
        cancelar: 'Cancelar',
        peligro: true,
        ...o,
        resolver,
      });
    });
  }

  responder(ok: boolean): void {
    const p = this.pedido();
    if (!p) return;
    this.pedido.set(null);
    p.resolver(ok);
  }
}
