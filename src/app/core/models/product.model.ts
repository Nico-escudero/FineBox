/**
 * Slug de categoría. Las categorías salen de la base (tabla categorias), así que
 * cualquier categoría nueva que cargue la clienta funciona sin tocar el código.
 */
export type Categoria = string;

/** Categoría visible en el sitio, en el orden en que se muestra. */
export interface CategoriaSitio {
  slug: Categoria;
  nombre: string;
}

export type Genero = 'femenino' | 'masculino' | 'unisex';

export interface Product {
  id: string;
  categoria: Categoria;
  marca: string;
  nombre: string;
  genero?: Genero;
  /** Subtipo libre: 'Body splash', 'Crema corporal', 'Kit', etc. */
  tipo?: string;
  /** Unidades disponibles. El carrito no deja pedir más que esto. */
  stock?: number;
  /** Estado público del stock (viene de la vista catalogo_publico). */
  estado?: StockEstado;
  /** Ruta o URL de la foto. Sin foto se dibuja una silueta CSS. */
  foto?: string;
  descripcion?: string;
  ficha?: Record<string, string>;
  /** Filas de la ficha en orden (sale de los campos de la categoría). Sin esto se usa FICHA_CLAVES. */
  fichaClaves?: string[];
  /** Precio minorista en pesos (redondeado). Sin precio: se consulta por WhatsApp. */
  precio?: number;
}

/** Mascota de FineBox (la cajita) para productos sin foto. Categorías nuevas: mascota de importados. */
const MASCOTA: Record<Categoria, string> = {
  arabes: 'mascota-perfumes-arabes',
  disenador: 'mascota-perfumes-disenador',
  nicho: 'mascota-perfumes-disenador',
  vs: 'mascota-victorias-secret',
  celulares: 'mascota-tecnologia',
  parlantes: 'mascota-tecnologia',
  computadoras: 'mascota-tecnologia',
};

export function mascotaDe(c: Categoria | undefined): string {
  return `img/${(c && MASCOTA[c]) ?? 'mascota-importados'}.webp`;
}

const fmtPesos = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

/** $ 165.178 */
export function pesos(n: number): string {
  return `$ ${fmtPesos.format(n)}`;
}

/** Filtro de categoría del catálogo. 'tecnologia' agrupa celulares, parlantes y computadoras. */
export type FiltroCategoria = 'todo' | 'tecnologia' | Categoria;

export type FiltroGenero = 'todos' | Genero;

export type StockEstado = 'disponible' | 'ultimas' | 'pedido';

export function stockEstado(stock: number): StockEstado {
  if (stock > 2) return 'disponible';
  if (stock > 0) return 'ultimas';
  return 'pedido';
}

/** Estado de stock de un producto, venga del JSON local (stock) o de Supabase (estado). */
export function estadoDe(p: Product): StockEstado {
  return p.estado ?? stockEstado(p.stock ?? 0);
}

export const STOCK_LABEL: Record<StockEstado, string> = {
  disponible: 'Disponible',
  ultimas: 'Últimas unidades',
  pedido: 'A pedido',
};

/** Nombres de las categorías conocidas (respaldo si la base no trae el nombre). */
export const CATEGORIA_LABEL: Record<Categoria, string> = {
  arabes: 'Perfumes árabes',
  disenador: 'Perfumes de diseñador',
  nicho: 'Perfumes de nicho',
  vs: "Victoria's Secret",
  celulares: 'Celulares',
  parlantes: 'Parlantes',
  computadoras: 'Computadoras',
  vapers: 'Vapers',
};

/** Las categorías del sitio sin base (catálogo local). */
export const CATEGORIAS_LOCALES: CategoriaSitio[] = Object.entries(CATEGORIA_LABEL).map(
  ([slug, nombre]) => ({ slug, nombre }),
);

export const GENERO_LABEL: Record<Genero, string> = {
  femenino: 'Femenino',
  masculino: 'Masculino',
  unisex: 'Unisex',
};

/**
 * Claves de la ficha técnica por categoría, en orden. Una categoría que no
 * está acá muestra los datos que tenga cargados el producto.
 */
export const FICHA_CLAVES: Record<Categoria, string[]> = {
  arabes: ['Género', 'Concentración', 'Notas de salida', 'Notas de corazón', 'Notas de fondo', 'Presentación'],
  disenador: ['Género', 'Concentración', 'Notas de salida', 'Notas de corazón', 'Notas de fondo', 'Presentación'],
  nicho: ['Género', 'Concentración', 'Notas de salida', 'Notas de corazón', 'Notas de fondo', 'Presentación'],
  vs: ['Tipo', 'Aroma', 'Presentación'],
  celulares: ['Capacidad', 'Color', 'Condición', 'Garantía'],
  parlantes: ['Batería', 'Resistencia al agua', 'Conectividad'],
  computadoras: ['Chip', 'Memoria', 'Almacenamiento', 'Pantalla'],
  vapers: ['Tipo', 'Sabor', 'Caladas', 'Batería'],
};

/** Categorías de perfumes: piden género y presentación, y el catálogo filtra por género. */
export const SLUGS_PERFUME: readonly string[] = ['arabes', 'disenador', 'nicho'];

export function esPerfume(c: FiltroCategoria): boolean {
  return SLUGS_PERFUME.includes(c);
}
