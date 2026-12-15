import { describe, expect, it } from 'vitest';
import { cajaContenido } from './fotos';

/** Imagen RGBA de prueba: fondo dado y un rectángulo de "producto". */
function imagen(ancho: number, alto: number, fondo: number[], rect: { x: number; y: number; w: number; h: number }) {
  const px = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      const i = (y * ancho + x) * 4;
      const dentro = x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      px.set(dentro ? [20, 20, 20, 255] : fondo, i);
    }
  }
  return px;
}

describe('cajaContenido', () => {
  it('encuentra el producto sobre fondo transparente', () => {
    const px = imagen(100, 80, [0, 0, 0, 0], { x: 30, y: 10, w: 20, h: 50 });
    expect(cajaContenido(px, 100, 80)).toEqual({ x: 30, y: 10, w: 20, h: 50 });
  });

  it('encuentra el producto sobre fondo blanco', () => {
    const px = imagen(60, 60, [255, 255, 255, 255], { x: 5, y: 20, w: 40, h: 10 });
    expect(cajaContenido(px, 60, 60)).toEqual({ x: 5, y: 20, w: 40, h: 10 });
  });

  it('tolera fondo casi blanco (compresión)', () => {
    const px = imagen(40, 40, [244, 246, 250, 255], { x: 10, y: 10, w: 5, h: 5 });
    expect(cajaContenido(px, 40, 40)).toEqual({ x: 10, y: 10, w: 5, h: 5 });
  });

  it('devuelve null si es todo fondo', () => {
    const px = imagen(10, 10, [255, 255, 255, 255], { x: 0, y: 0, w: 0, h: 0 });
    expect(cajaContenido(px, 10, 10)).toBeNull();
  });
});
