import { describe, expect, it } from 'vitest';
import { ConfigPrecios, calcularPrecios } from './precios';

const cfg: ConfigPrecios = {
  dolar_blue_venta: 1680,
  pasador_pct: 15,
  margen_mayorista_ext_pct: 10,
  margen_mayorista_pct: 25,
  margen_minorista_pct: 50,
};

describe('calcularPrecios', () => {
  it('pasador en porcentaje: costo × (1 + %)', () => {
    expect(calcularPrecios(57, 15, cfg).base_usd).toBe(65.55);
    expect(calcularPrecios(57, 5, cfg).base_usd).toBe(59.85);
  });

  it('pasador fijo en pesos: costo + pesos / dólar, truncado', () => {
    // 3000 / 1680 = 1,7857… → 1,78
    const pr = calcularPrecios(50, 0, cfg, 3000);
    expect(pr.base_usd).toBe(51.78);
    expect(pr.minorista_usd).toBe(77.67);
  });

  it('sin dólar, el pasador fijo no suma', () => {
    expect(calcularPrecios(50, 0, { ...cfg, dolar_blue_venta: 0 }, 3000).base_usd).toBe(50);
  });
});
