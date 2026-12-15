import { Precios, formato } from './precios';

export type TipoVenta = 'mayorista_ext' | 'mayorista' | 'minorista';
export type Moneda = 'USD' | 'ARS';

export const TIPOS_VENTA: { id: TipoVenta; label: string }[] = [
  { id: 'mayorista_ext', label: 'Mayorista (EXT)' },
  { id: 'mayorista', label: 'Mayorista' },
  { id: 'minorista', label: 'Minorista' },
];

export const MONEDAS: { id: Moneda; label: string }[] = [
  { id: 'USD', label: 'Dólares' },
  { id: 'ARS', label: 'Pesos' },
];

export function tipoVentaLabel(t: string): string {
  return TIPOS_VENTA.find((x) => x.id === t)?.label ?? t;
}

/** Precio por unidad según lista y moneda. Misma elección que la RPC crear_nota. */
export function precioUnitario(pr: Precios, tipo: TipoVenta, moneda: Moneda): number {
  const key = `${tipo}_${moneda === 'USD' ? 'usd' : 'ars'}` as keyof Precios;
  return pr[key];
}

/** precio × cantidad redondeado a centavos, como round(precio * cantidad, 2) en la base. */
export function importe(precio: number, cantidad: number): number {
  return Math.round(Math.round(precio * 100) * cantidad) / 100;
}

export function sumar(importes: number[]): number {
  return importes.reduce((t, n) => t + Math.round(n * 100), 0) / 100;
}

export function dinero(n: number, moneda: Moneda): string {
  return moneda === 'USD' ? formato.usd(n) : formato.ars(n);
}

/** Lo que muestra (e imprime) el documento, venga de un borrador o de una nota guardada. */
export interface DocNota {
  numero: number | null;
  fecha: Date;
  cliente: string | null;
  tipo: TipoVenta;
  moneda: Moneda;
  dolar: number;
  items: { categoria: string; descripcion: string; cantidad: number; precio: number; importe: number }[];
  total: number;
}

export function numeroNota(n: number): string {
  return String(n).padStart(4, '0');
}
