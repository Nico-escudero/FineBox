/**
 * Misma fórmula que la vista lista_precios y que la hoja "LISTA DE PRECIOS":
 *   base = costo × (1 + pasador%)        → truncado a 2 decimales
 *        + pasador$ / dólar               → truncado a 2 decimales (pasador fijo en pesos)
 *   lista = base × (1 + margen%)         → truncado a 2 decimales
 *   pesos = lista (ya truncada) × dólar  → redondeado a centavos
 *
 * Se calcula en centavos enteros para no arrastrar errores de punto flotante
 * (57 × 1,15 en float da 65,549999…; en centavos da 65,55 exacto).
 */

export interface ConfigPrecios {
  dolar_blue_venta: number;
  pasador_pct: number;
  margen_mayorista_ext_pct: number;
  margen_mayorista_pct: number;
  margen_minorista_pct: number;
}

export interface Precios {
  base_usd: number;
  base_ars: number;
  mayorista_ext_usd: number;
  mayorista_usd: number;
  minorista_usd: number;
  mayorista_ext_ars: number;
  mayorista_ars: number;
  minorista_ars: number;
}

const cent = (n: number) => Math.round(n * 100);

/** cents × (1 + pct/100), truncado a centavos. pct con hasta 2 decimales. */
function aplicarPct(cents: number, pct: number): number {
  const bp = cent(pct); // basis points × 1 (pct × 100)
  return Math.floor((cents * (10000 + bp)) / 10000);
}

export function calcularPrecios(costoUsd: number, pasadorPct: number, cfg: ConfigPrecios, pasadorArs = 0): Precios {
  const dolar = cent(cfg.dolar_blue_venta);
  const fijo = dolar > 0 ? Math.floor((cent(pasadorArs) * 100) / dolar) : 0;
  const base = aplicarPct(cent(costoUsd), pasadorPct) + fijo;
  const ext = aplicarPct(base, cfg.margen_mayorista_ext_pct);
  const may = aplicarPct(base, cfg.margen_mayorista_pct);
  const min = aplicarPct(base, cfg.margen_minorista_pct);
  const ars = (c: number) => Math.round((c * dolar) / 100) / 100;
  return {
    base_usd: base / 100,
    base_ars: ars(base),
    mayorista_ext_usd: ext / 100,
    mayorista_usd: may / 100,
    minorista_usd: min / 100,
    mayorista_ext_ars: ars(ext),
    mayorista_ars: ars(may),
    minorista_ars: ars(min),
  };
}

const fmtUsd = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtArs = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const fmtArsDec = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtEntero = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

export const formato = {
  usd: (n: number) => `US$ ${fmtUsd.format(n)}`,
  usdCorto: (n: number) => fmtUsd.format(n),
  ars: (n: number) => `$${(Number.isInteger(n) ? fmtArs : fmtArsDec).format(n)}`,
  entero: (n: number) => fmtEntero.format(n),
};
