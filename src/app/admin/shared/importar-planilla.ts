import { normalizar, parsearCsv, parsearNumero } from './csv';

/** Lo que aporta un archivo sobre un producto. null = el archivo no trae ese dato. */
export interface Parcial {
  texto: string;
  /** Sección de la planilla (PERFUMERIA, VAPERS…) o valor de la columna Categoría. */
  seccion: string | null;
  stock: number | null;
  costo: number | null;
  pasador: number | null;
}

const RE_PRODUCTO = /^(producto|nombre|articulo|artículo|descripcion|descripción)/i;

/**
 * Lee un CSV. Acepta:
 * - las hojas de la planilla de FineBox tal cual: la 1ª fila es "STOCK FINEBOX | PRECIO DE COMPRA | ELEGIR PASADOR…"
 *   y los productos van agrupados bajo filas de sección en mayúsculas (PERFUMERIA, VAPERS…).
 *   En la hoja STOCK la cantidad está en la 2ª columna, sin encabezado.
 * - el CSV de "Exportar a Sheets" (encabezados Producto, Categoría, Stock…).
 */
export function leerArchivo(texto: string): Parcial[] {
  const tabla = parsearCsv(texto);
  if (!tabla.length) throw new Error('el archivo está vacío.');
  let iHeader = tabla.findIndex((r) => r.some((c) => RE_PRODUCTO.test(c.trim())));
  let cProd = 0;
  if (iHeader === -1) {
    iHeader = 0;
  } else {
    cProd = tabla[iHeader].findIndex((c) => RE_PRODUCTO.test(c.trim()));
  }
  const header = tabla[iHeader].map((c) => normalizar(c));
  const col = (ok: (h: string) => boolean) => header.findIndex((h, i) => i !== cProd && ok(h));
  const cCat = col((h) => /categ/.test(h));
  let cStock = col((h) => /^(stock|cant)/.test(h));
  const cCosto = col((h) => /(compra|costo)/.test(h));
  // "Elegir pasador" / "Pasador %", pero no "Precio con pasador".
  const cPasador = col((h) => /pasador/.test(h) && !/precio/.test(h));
  const datos = tabla.slice(iHeader + 1).filter((r) => (r[cProd] ?? '').trim());

  if (cStock === -1 && cCosto === -1) {
    const entero = (v: string | undefined) => /^\s*\d+\s*$/.test(v ?? '');
    const conCantidad = datos.filter((r) => entero(r[cProd + 1])).length;
    if (conCantidad > datos.length / 2) cStock = cProd + 1;
  }
  if (cStock === -1 && cCosto === -1) {
    throw new Error('no encontramos las columnas de stock ni de precio de compra.');
  }

  const vistos = new Set<string>();
  const out: Parcial[] = [];
  let seccion: string | null = null;
  for (const r of datos) {
    const texto = r[cProd].trim();
    if (/^total/i.test(texto)) continue;
    const stockN = cStock >= 0 ? parsearNumero(r[cStock]) : null;
    const costoN = cCosto >= 0 ? parsearNumero(r[cCosto]) : null;
    const esMayuscula = /\p{Lu}/u.test(texto) && texto === texto.toLocaleUpperCase('es');
    if (esMayuscula && stockN === null && costoN === null) {
      seccion = texto;
      continue;
    }
    const clave = normalizar(texto);
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const pasadorN = cPasador >= 0 ? parsearNumero(r[cPasador]) : null;
    const catTxt = cCat >= 0 ? (r[cCat] ?? '').trim() : '';
    out.push({
      texto,
      seccion: catTxt || seccion,
      stock: stockN === null ? null : Math.max(0, Math.round(stockN)),
      // En la planilla "USD $0,00" es costo sin cargar: no pisa el costo del panel.
      costo: costoN === null || costoN <= 0 ? null : Math.round(costoN * 100) / 100,
      pasador: pasadorN === null || pasadorN < 0 ? null : pasadorN,
    });
  }
  return out;
}

/** Une los archivos por nombre: el stock sale de la hoja STOCK y el costo de LISTA DE PRECIOS. */
export function unirParciales(archivos: Parcial[][]): Parcial[] {
  const unidos = new Map<string, Parcial>();
  for (const lista of archivos) {
    for (const p of lista) {
      const clave = normalizar(p.texto);
      const prev = unidos.get(clave);
      unidos.set(
        clave,
        prev
          ? {
              texto: prev.texto,
              seccion: prev.seccion ?? p.seccion,
              stock: p.stock ?? prev.stock,
              costo: p.costo ?? prev.costo,
              pasador: p.pasador ?? prev.pasador,
            }
          : p,
      );
    }
  }
  return [...unidos.values()];
}
