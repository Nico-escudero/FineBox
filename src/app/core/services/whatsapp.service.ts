import { Injectable } from '@angular/core';
import { Product, pesos } from '../models/product.model';

/** Renglón del pedido que se manda por WhatsApp. */
export interface ItemPedido {
  marca: string;
  nombre: string;
  cantidad: number;
  precio?: number;
}

export interface CanjeDatos {
  modelo: string;
  almacenamiento: string;
  bateria: string;
  detalles: string;
  deseado: string;
}

/** Número, datos de contacto y mensajes prearmados de WhatsApp, en un solo lugar. */
@Injectable({ providedIn: 'root' })
export class WhatsappService {
  readonly numero = '5492494251612';
  readonly numeroVisible = '+54 9 2494 25-1612';

  readonly direccion = '11 de Septiembre 359, Tandil';
  readonly mapsUrl =
    'https://www.google.com/maps/search/?api=1&query=11%20de%20Septiembre%20359%2C%20Tandil%2C%20Buenos%20Aires';
  readonly instagramUrl = 'https://www.instagram.com/fineboxtandil/';
  readonly instagramUser = '@fineboxtandil';

  readonly mensajes = {
    general: 'Hola FineBox! Quería hacer una consulta.',
    mayorista: 'Hola FineBox! Quiero recibir la lista mayorista.',
    showroom: 'Hola FineBox! Quiero pedir una cita para conocer el showroom.',
  } as const;

  /** Arma el enlace wa.me con el mensaje codificado. */
  link(mensaje: string): string {
    return `https://wa.me/${this.numero}?text=${encodeURIComponent(mensaje)}`;
  }

  general(): string {
    return this.link(this.mensajes.general);
  }

  mayorista(): string {
    return this.link(this.mensajes.mayorista);
  }

  showroom(): string {
    return this.link(this.mensajes.showroom);
  }

  /** Botón "Consultar" de la tarjeta. */
  producto(p: Pick<Product, 'marca' | 'nombre'>): string {
    return this.link(`Hola FineBox! Quería consultar el precio de ${p.marca} ${p.nombre}.`);
  }

  /** Botón del pop-up de producto. */
  productoInfo(p: Pick<Product, 'marca' | 'nombre'>): string {
    return this.link(`Hola FineBox! Quiero más información sobre ${p.marca} ${p.nombre}.`);
  }

  /** Pedido del carrito, renglón por renglón, con total. */
  pedido(items: ItemPedido[]): string {
    const lineas = items.map((i) => {
      const nombre = [i.marca, i.nombre].filter(Boolean).join(' ');
      const precio = i.precio === undefined ? 'precio a confirmar' : pesos(i.precio * i.cantidad);
      return `• ${i.cantidad} × ${nombre} — ${precio}`;
    });
    const total = items.reduce((s, i) => s + (i.precio ?? 0) * i.cantidad, 0);
    const faltan = items.some((i) => i.precio === undefined);
    const pie =
      total > 0
        ? `Total: ${pesos(total)}${faltan ? ' + lo que haya que confirmar' : ''}`
        : '¿Me pasan el total?';
    return this.link(
      ['Hola FineBox! Quiero hacer este pedido:', '', ...lineas, '', pie, '', '¿Me confirman disponibilidad y cómo seguimos?'].join(
        '\n',
      ),
    );
  }

  canje(d: CanjeDatos): string {
    const detalles = d.detalles.trim() || 'Está sin detalles';
    const fin = /\.$/.test(detalles) ? '' : '.';
    const deseado =
      d.deseado === 'Todavía no sé'
        ? 'Todavía no sé qué modelo llevarme.'
        : `Me interesa ${d.deseado}.`;
    return this.link(
      `Hola FineBox! Quiero cotizar el Plan Canje. Tengo un ${d.modelo} de ${d.almacenamiento} ` +
        `(batería: ${d.bateria}). Detalles: ${detalles}${fin} ${deseado}`,
    );
  }
}
