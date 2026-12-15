export const MAX_FOTOS = 1;
export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const LADO_MAX = 1200;
const CALIDAD = 0.82;

/** Margen alrededor del producto, como fracción del lado del cuadrado. */
const MARGEN = 0.06;
/** Diferencia de color (0–255 por canal) que todavía cuenta como fondo. */
const TOLERANCIA = 28;

export interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Caja del producto dentro de la imagen: todo lo que no es fondo.
 * El fondo es transparente, o el color de las esquinas (blanco, gris…).
 * Devuelve null si la imagen es toda fondo.
 */
export function cajaContenido(px: Uint8ClampedArray, ancho: number, alto: number): Caja | null {
  const at = (x: number, y: number) => (y * ancho + x) * 4;
  // Color de fondo: el promedio de las cuatro esquinas.
  const esquinas = [at(0, 0), at(ancho - 1, 0), at(0, alto - 1), at(ancho - 1, alto - 1)];
  const transparente = esquinas.every((i) => px[i + 3] < 24);
  const fondo = [0, 1, 2].map((c) => esquinas.reduce((s, i) => s + px[i + c], 0) / 4);
  const esFondo = (i: number) => {
    if (px[i + 3] < 24) return true;
    if (transparente) return false;
    return (
      Math.abs(px[i] - fondo[0]) <= TOLERANCIA &&
      Math.abs(px[i + 1] - fondo[1]) <= TOLERANCIA &&
      Math.abs(px[i + 2] - fondo[2]) <= TOLERANCIA
    );
  };
  let x0 = ancho,
    y0 = alto,
    x1 = -1,
    y1 = -1;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      if (esFondo(at(x, y))) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/**
 * Convierte una imagen a WEBP cuadrado de hasta 1200 px, en el navegador:
 * recorta el borde vacío y centra el producto con el mismo margen siempre.
 * Así todos los productos se ven del mismo tamaño en el catálogo.
 */
export async function aWebp(file: File | Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const { width: w, height: h } = bitmap;

  // 1) Buscar el producto (en una copia chica, para que sea rápido).
  const escalaLectura = Math.min(1, 400 / Math.max(w, h));
  const lw = Math.max(1, Math.round(w * escalaLectura));
  const lh = Math.max(1, Math.round(h * escalaLectura));
  const lectura = document.createElement('canvas');
  lectura.width = lw;
  lectura.height = lh;
  const lctx = lectura.getContext('2d', { willReadFrequently: true });
  if (!lctx) throw new Error('El navegador no puede procesar imágenes.');
  lctx.drawImage(bitmap, 0, 0, lw, lh);
  const datos = lctx.getImageData(0, 0, lw, lh).data;
  const chica = cajaContenido(datos, lw, lh);
  const caja: Caja = chica
    ? {
        x: Math.max(0, Math.floor(chica.x / escalaLectura) - 1),
        y: Math.max(0, Math.floor(chica.y / escalaLectura) - 1),
        w: Math.min(w, Math.ceil(chica.w / escalaLectura) + 2),
        h: Math.min(h, Math.ceil(chica.h / escalaLectura) + 2),
      }
    : { x: 0, y: 0, w, h };
  // Color de fondo para rellenar el cuadrado (transparente si la foto lo era).
  const [r, g, b, a] = [datos[0], datos[1], datos[2], datos[3]];

  // 2) Dibujar el producto centrado en un cuadrado con margen.
  const ladoContenido = Math.max(caja.w, caja.h);
  const ladoTotal = ladoContenido / (1 - 2 * MARGEN);
  const escala = Math.min(1, LADO_MAX / ladoTotal);
  const lado = Math.round(ladoTotal * escala);
  const canvas = document.createElement('canvas');
  canvas.width = lado;
  canvas.height = lado;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no puede procesar imágenes.');
  if (a >= 24) {
    ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
    ctx.fillRect(0, 0, lado, lado);
  }
  const dw = caja.w * escala;
  const dh = caja.h * escala;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, caja.x, caja.y, caja.w, caja.h, (lado - dw) / 2, (lado - dh) / 2, dw, dh);
  bitmap.close();

  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', CALIDAD));
  if (!blob) throw new Error('No se pudo convertir la imagen a WEBP.');
  return blob;
}

/** Nombre de archivo seguro: sin acentos, espacios ni extensión. */
export function slugArchivo(nombre: string): string {
  return (
    nombre
      .replace(/\.[^.]+$/, '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'foto'
  );
}

/** Ruta en Storage: {producto_id}/{timestamp}-{nombre}.webp */
export function rutaFoto(productoId: string, nombre: string): string {
  return `${productoId}/${Date.now()}-${slugArchivo(nombre)}.webp`;
}
