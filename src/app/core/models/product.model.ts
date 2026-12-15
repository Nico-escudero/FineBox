export type Categoria = 'arabes' | 'disenador' | 'vs' | 'celulares' | 'parlantes' | 'computadoras';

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
  /** Precio minorista en pesos (redondeado). Sin precio: se consulta por WhatsApp. */
  precio?: number;
}

/** Mascota de FineBox (la cajita) para productos sin foto. */
const MASCOTA: Record<Categoria, string> = {
  arabes: 'mascota-perfumes-arabes',
  disenador: 'mascota-perfumes-disenador',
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
export type FiltroCategoria = 'todo' | Categoria | 'tecnologia';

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

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  arabes: 'Perfumes árabes',
  disenador: 'Perfumes de diseñador',
  vs: "Victoria's Secret",
  celulares: 'Celulares',
  parlantes: 'Parlantes',
  computadoras: 'Computadoras',
};

export const GENERO_LABEL: Record<Genero, string> = {
  femenino: 'Femenino',
  masculino: 'Masculino',
  unisex: 'Unisex',
};

/** Claves de la ficha técnica por categoría, en orden. */
export const FICHA_CLAVES: Record<Categoria, string[]> = {
  arabes: ['Género', 'Notas de salida', 'Notas de corazón', 'Notas de fondo', 'Presentación'],
  disenador: ['Género', 'Notas de salida', 'Notas de corazón', 'Notas de fondo', 'Presentación'],
  vs: ['Tipo', 'Aroma', 'Presentación'],
  celulares: ['Capacidad', 'Color', 'Condición', 'Garantía'],
  parlantes: ['Batería', 'Resistencia al agua', 'Conectividad'],
  computadoras: ['Chip', 'Memoria', 'Almacenamiento', 'Pantalla'],
};

export function esPerfume(c: FiltroCategoria): boolean {
  return c === 'arabes' || c === 'disenador';
}
