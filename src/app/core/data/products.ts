import { Categoria, Genero, Product } from '../models/product.model';

/**
 * Catálogo local (planilla de la clienta). Reemplazable por Supabase
 * (vista catalogo_publico) cambiando el ProductsSource en app.config.ts.
 *
 * Fichas: solo se cargan datos ciertos. Lo que falta se muestra como
 * "A completar". No inventar notas ni especificaciones.
 */

const M: Genero = 'masculino';
const F: Genero = 'femenino';
const U: Genero = 'unisex';

let seq = 0;
function p(
  categoria: Categoria,
  marca: string,
  nombre: string,
  stock: number,
  extra: Partial<Product> = {},
): Product {
  seq += 1;
  return { id: `${categoria}-${String(seq).padStart(3, '0')}`, categoria, marca, nombre, stock, ...extra };
}

const vsTipo = (tipo: string, aroma?: string, presentacion?: string): Partial<Product> => {
  const ficha: Record<string, string> = { Tipo: tipo };
  if (aroma) ficha['Aroma'] = aroma;
  if (presentacion) ficha['Presentación'] = presentacion;
  return { tipo, ficha };
};

export const PRODUCTS: Product[] = [
  // Perfumes árabes
  p('arabes', 'Lattafa', 'Asad Zanzibar', 3, { genero: M }),
  p('arabes', 'Lattafa', 'Khamrah Qahwa', 1, { genero: U }),
  p('arabes', 'Lattafa', 'Yara Tous', 1, { genero: U }),
  p('arabes', 'Lattafa', 'Fakhar', 5, { genero: F }),
  p('arabes', 'Lattafa', 'Badee Noble Blush', 2, { genero: F }),
  p('arabes', 'Lattafa', 'Asad Bourbon', 3, { genero: M }),
  p('arabes', 'Rasasi', 'Hawas Ice', 2, { genero: M }),
  p('arabes', 'Rasasi', 'Hawas Diva', 1, { genero: F }),
  p('arabes', 'Armaf', 'Club de Nuit Intense Man', 0, { genero: M }),
  p('arabes', 'Armaf', '9 PM', 2, { genero: M }),
  p('arabes', 'Bharara', 'King', 2, { genero: M }),
  p('arabes', 'Al Haramain', "L'Aventure", 1, { genero: F }),
  p('arabes', 'French Avenue', 'Liquid Brun', 2, { genero: U }),
  p('arabes', 'Rayhaan', 'Pretty in Pink', 3, { genero: F }),

  // Perfumes de diseñador
  p('disenador', 'Dior', 'Sauvage Parfum', 2, { genero: M }),
  p('disenador', 'Dior', 'Miss Dior Parfum', 1, { genero: F }),
  p('disenador', 'Dolce & Gabbana', 'Light Blue', 3, { genero: U }),
  p('disenador', 'Paco Rabanne', 'Invictus', 2, { genero: M }),
  p('disenador', 'Jean Paul Gaultier', 'Divine', 1, { genero: F }),
  p('disenador', 'Jean Paul Gaultier', 'Scandal', 0, { genero: F }),
  p('disenador', 'Carolina Herrera', 'La Bomba', 1, { genero: F }),
  p('disenador', 'Montale', 'Starry Nights', 5, { genero: U }),
  p('disenador', 'Montale', 'Arabians Tonka', 8, { genero: M }),
  p('disenador', 'Bvlgari', 'Man in Black', 2, { genero: M }),

  // Victoria's Secret
  p('vs', "Victoria's Secret", 'Body splash Bare Vanilla', 28, vsTipo('Body splash', 'Bare Vanilla')),
  p('vs', "Victoria's Secret", 'Body splash Velvet Petals', 11, vsTipo('Body splash', 'Velvet Petals')),
  p('vs', "Victoria's Secret", 'Body splash Temptation Shimmer', 10, vsTipo('Body splash', 'Temptation Shimmer')),
  p('vs', "Victoria's Secret", 'Body splash Midnight Bloom', 9, vsTipo('Body splash', 'Midnight Bloom')),
  p('vs', "Victoria's Secret", 'Crema corporal Aqua Kiss', 20, vsTipo('Crema corporal', 'Aqua Kiss')),
  p('vs', "Victoria's Secret", 'Crema corporal Coconut', 8, vsTipo('Crema corporal', 'Coconut')),
  p('vs', "Victoria's Secret", 'Crema corporal Love Spell', 0, vsTipo('Crema corporal', 'Love Spell')),
  p('vs', "Victoria's Secret", 'Kit 2 piezas 75 ml', 16, vsTipo('Kit', undefined, '2 piezas de 75 ml')),

  // Celulares (de ejemplo: confirmar con la clienta)
  p('celulares', 'Apple', 'iPhone 16', 2),
  p('celulares', 'Apple', 'iPhone 16 Pro', 2),
  p('celulares', 'Apple', 'iPhone 16 Pro Max', 1),

  // Parlantes
  p('parlantes', 'JBL', 'Flip 7', 1),
  p('parlantes', 'JBL', 'Charger 6', 1),
  p('parlantes', 'JBL', 'Clip 5', 2),
  p('parlantes', 'JBL', 'Go Essential 2', 2),
  p('parlantes', 'JBL', 'Boombox 4', 1),

  // Computadoras: vacía por ahora (muestra el estado vacío).
];
