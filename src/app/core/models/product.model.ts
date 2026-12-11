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
  /** Stock exacto: solo existe en el catálogo local. Supabase nunca lo expone al público. */
  stock?: number;
  /** Estado público del stock (viene de la vista catalogo_publico). */
  estado?: StockEstado;
  /** Ruta o URL de la foto. Sin foto se dibuja una silueta CSS. */
  foto?: string;
  descripcion?: string;
  ficha?: Record<string, string>;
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
