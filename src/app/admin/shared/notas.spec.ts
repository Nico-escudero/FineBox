import { describe, expect, it } from 'vitest';
import { importe, numeroNota, precioUnitario, sumar } from './notas';
import { ConfigPrecios, calcularPrecios } from './precios';

const cfg: ConfigPrecios = {
  dolar_blue_venta: 1680,
  pasador_pct: 15,
  margen_mayorista_ext_pct: 10,
  margen_mayorista_pct: 25,
  margen_minorista_pct: 50,
};

describe('notas', () => {
  // Mismo caso que la hoja FACTURA de la clienta (Mayorista EXT, USD).
  it('reproduce los importes de la hoja FACTURA', () => {
    const p = (costo: number) => precioUnitario(calcularPrecios(costo, 15, cfg), 'mayorista_ext', 'USD');
    const filas = [
      importe(p(22), 2), // Armaf 9 am dive
      importe(p(41), 1), // Armaf 9 pm night
      importe(p(30), 5), // Armaf beach party
      importe(p(30), 6),
    ];
    expect(filas).toEqual([55.66, 51.86, 189.75, 227.7]);
    expect(sumar(filas)).toBe(524.97);
  });

  it('elige la lista en pesos', () => {
    const pr = calcularPrecios(57, 15, cfg);
    expect(precioUnitario(pr, 'minorista', 'ARS')).toBe(165177.6);
    expect(importe(165177.6, 3)).toBe(495532.8);
  });

  it('formatea el número de nota', () => {
    expect(numeroNota(7)).toBe('0007');
  });
});
