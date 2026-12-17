import { describe, expect, it } from 'vitest';
import {
  generoDe,
  leerFichaPegada,
  leerLote,
  nombreSinConcentracion,
  normalizarEtiqueta,
  separarConcentracion,
  separarGenero,
} from './pegar-ficha';

const TEXTO = `Acá tenés la ficha completa para copiar y pegar:

Datos del producto
Nombre *: Club de Nuit Blue Iconic

Marca: Armaf

Categoría *: Perfumes árabes

Género: Hombre

Descripción para la web:

Ideal para oficina, uso diario, salidas y ocasiones especiales.

Ficha técnica
Notas de salida: Pomelo, limón, menta.

Presentación: 105 ml.`;

describe('leerFichaPegada', () => {
  it('lee el texto "Campo: valor" de Gemini, con valor en la línea de abajo', () => {
    const m = leerFichaPegada(TEXTO);
    expect(m.get('nombre')).toBe('Club de Nuit Blue Iconic');
    expect(m.get('marca')).toBe('Armaf');
    expect(m.get('categoria')).toBe('Perfumes árabes');
    expect(m.get('genero')).toBe('Hombre');
    expect(m.get('descripcion para la web')).toBe('Ideal para oficina, uso diario, salidas y ocasiones especiales.');
    expect(m.get('notas de salida')).toBe('Pomelo, limón, menta.');
    expect(m.get('presentacion')).toBe('105 ml.');
  });

  it('lee JSON envuelto en ```json, anidado y con listas', () => {
    const m = leerFichaPegada(
      'Acá va:\n```json\n{"Nombre":"Khamrah","Ficha técnica":{"Notas de fondo":["vainilla","ámbar"],"notas_salida":"canela"}}\n```',
    );
    expect(m.get('nombre')).toBe('Khamrah');
    expect(m.get('notas de fondo')).toBe('vainilla, ámbar');
    expect(m.get('notas salida')).toBe('canela');
  });

  it('lee markdown con negritas y viñetas', () => {
    const m = leerFichaPegada('- **Marca:** Lattafa\n* **Familia olfativa**: Oriental');
    expect(m.get('marca')).toBe('Lattafa');
    expect(m.get('familia olfativa')).toBe('Oriental');
  });
});

describe('generoDe', () => {
  it('traduce las formas comunes', () => {
    expect(generoDe('Hombre')).toBe('Masculino');
    expect(generoDe('Femenino')).toBe('Femenino');
    expect(generoDe('Unisex (compartido)')).toBe('Unisex');
    expect(generoDe('Sin dato')).toBeNull();
  });
});

describe('normalizarEtiqueta', () => {
  it('saca acentos, asteriscos y guiones bajos', () => {
    expect(normalizarEtiqueta('Categoría *')).toBe('categoria');
    expect(normalizarEtiqueta('notas_corazon')).toBe('notas corazon');
  });
});

describe('nombreSinConcentracion / separarConcentracion', () => {
  it('saca la concentración del nombre y la devuelve aparte', () => {
    expect(nombreSinConcentracion('Club de Nuit Blue Iconic Eau de Parfum')).toBe('Club de Nuit Blue Iconic');
    expect(nombreSinConcentracion('Khamrah (EDP)')).toBe('Khamrah');
    expect(nombreSinConcentracion('9 PM - EDT')).toBe('9 PM');
    expect(separarConcentracion('Amber Oud Dubai Night Extract De Parfum')).toEqual({
      nombre: 'Amber Oud Dubai Night',
      concentracion: 'Extrait de Parfum',
    });
    expect(separarConcentracion('Sauvage Parfum')).toEqual({ nombre: 'Sauvage', concentracion: 'Parfum' });
    expect(separarConcentracion('Khamrah')).toEqual({ nombre: 'Khamrah', concentracion: null });
  });
});

describe('leerLote', () => {
  it('lee un array en ```json y un objeto con el array adentro', () => {
    const r = leerLote('```json\n[{"id":"a1","Marca":"Armaf","Ficha":{"Notas de fondo":["ámbar"]}},{"id":"b2"}]\n```');
    expect(r?.length).toBe(2);
    expect(r?.[0].get('id')).toBe('a1');
    expect(r?.[0].get('notas de fondo')).toBe('ámbar');
    expect(leerLote('{"productos":[{"id":"x"}]}')?.[0].get('id')).toBe('x');
    expect(leerLote('nada')).toBeNull();
  });
});

describe('separarGenero', () => {
  it('saca femenino/masculino/unisex del nombre pero no "Pour Homme"', () => {
    expect(separarGenero('Yara Candy (femenino)')).toEqual({ nombre: 'Yara Candy', genero: 'Femenino' });
    expect(separarGenero('Yara Kit (femenino)4 Piesas')).toEqual({ nombre: 'Yara Kit 4 Piesas', genero: 'Femenino' });
    expect(separarGenero('Hawas London Unisex')).toEqual({ nombre: 'Hawas London', genero: 'Unisex' });
    expect(separarGenero('Scandal Pour Homme')).toEqual({ nombre: 'Scandal Pour Homme', genero: null });
  });
});
