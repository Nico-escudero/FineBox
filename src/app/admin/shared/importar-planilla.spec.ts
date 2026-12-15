import { describe, expect, it } from 'vitest';
import { leerArchivo, unirParciales } from './importar-planilla';

// Extractos de los CSV que descarga Google Sheets de cada hoja (Archivo › Descargar › CSV).
const STOCK = [
  'STOCK FINEBOX,,',
  ',,',
  'PERFUMERIA,,',
  'Afnan supremacy kit hombre,0,',
  'Al haramain l aventure femenino,1,',
  'desodorante cande femenino ,10,',
  'World cup,,',
  ',,',
  "VICTORIA'S SECRET,,",
  'body bare vainilla,28,',
  ',,',
  'VAPERS,,',
  'ignite v55,19,',
].join('\r\n');

const LISTA = [
  'STOCK FINEBOX,"PRECIO DE\nCOMPRA","ELEGIR\nPASADOR","PRECIO CON\nPASADOR","LISTA MAYORISTA\nUSD (EXT)"',
  ',,,,',
  'PERFUMERIA,____________,,,10%',
  'Afnan supremacy kit hombre,"USD $57,00",15%,"USD $65,55","USD $72,10"',
  'Al haramain l aventure femenino,"USD $22,50",20%,"USD $25,88","USD $28,46"',
  'Haramain gold extreme,"USD $0,00",15%,,',
  'desodorante cande femenino ,"USD $4,00",15%,,',
  'World cup,"USD $50,00",15%,,',
  ',,,,',
  "VICTORIA'S SECRET,________,______,,",
  'body bare vainilla,"USD $12,50",15%,,',
  ',,,,',
  'PARLANTES,________,______,,',
  'Jbl boombox 4,"USD $396,00",15%,,',
].join('\r\n');

describe('leerArchivo', () => {
  it('lee la hoja STOCK: cantidad en la 2ª columna y secciones como categoría', () => {
    const r = leerArchivo(STOCK);
    expect(r.map((p) => p.texto)).toEqual([
      'Afnan supremacy kit hombre',
      'Al haramain l aventure femenino',
      'desodorante cande femenino',
      'World cup',
      'body bare vainilla',
      'ignite v55',
    ]);
    expect(r[0]).toEqual({ texto: 'Afnan supremacy kit hombre', seccion: 'PERFUMERIA', stock: 0, costo: null, pasador: null });
    expect(r[3].stock).toBeNull();
    expect(r[4].seccion).toBe("VICTORIA'S SECRET");
    expect(r[5]).toMatchObject({ seccion: 'VAPERS', stock: 19 });
  });

  it('lee LISTA DE PRECIOS: costo, pasador y secciones', () => {
    const r = leerArchivo(LISTA);
    expect(r).toHaveLength(7);
    expect(r[0]).toEqual({ texto: 'Afnan supremacy kit hombre', seccion: 'PERFUMERIA', stock: null, costo: 57, pasador: 15 });
    expect(r[1]).toMatchObject({ costo: 22.5, pasador: 20 });
    expect(r[2].costo).toBeNull(); // USD $0,00 = sin cargar
    expect(r.at(-1)).toMatchObject({ texto: 'Jbl boombox 4', seccion: 'PARLANTES', costo: 396 });
  });

  it('sigue leyendo el CSV de "Exportar a Sheets"', () => {
    const csv = 'Producto;Categoría;Stock;Precio de compra (USD);Pasador %;Precio con pasador (USD)\r\nArmaf 9 pm;Perfumes árabes;3;23;15;26,45';
    expect(leerArchivo(csv)).toEqual([{ texto: 'Armaf 9 pm', seccion: 'Perfumes árabes', stock: 3, costo: 23, pasador: 15 }]);
  });
});

describe('unirParciales', () => {
  it('junta stock y costo por nombre, en cualquier orden', () => {
    for (const orden of [
      [STOCK, LISTA],
      [LISTA, STOCK],
    ]) {
      const r = unirParciales(orden.map(leerArchivo));
      const afnan = r.find((p) => p.texto === 'Afnan supremacy kit hombre');
      expect(afnan).toMatchObject({ stock: 0, costo: 57, pasador: 15, seccion: 'PERFUMERIA' });
      expect(r.find((p) => p.texto.startsWith('desodorante cande'))).toMatchObject({ stock: 10, costo: 4 });
      expect(r.find((p) => p.texto === 'ignite v55')).toMatchObject({ stock: 19, costo: null });
      expect(r.find((p) => p.texto === 'Jbl boombox 4')).toMatchObject({ stock: null, costo: 396 });
    }
  });
});
