export const MAX_FOTOS = 4;
export const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp'];
const LADO_MAX = 1200;
const CALIDAD = 0.82;

/** Convierte una imagen a WEBP de 1200px máximo (lado mayor), en el navegador. */
export async function aWebp(file: File | Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const escala = Math.min(1, LADO_MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * escala);
  const h = Math.round(bitmap.height * escala);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no puede procesar imágenes.');
  ctx.drawImage(bitmap, 0, 0, w, h);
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
