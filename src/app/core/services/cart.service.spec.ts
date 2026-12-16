import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../models/product.model';
import { CartService } from './cart.service';
import { ProductsService } from './products.service';
import { ProductsSource } from './products-source';

const prod = (id: string, stock?: number): Product => ({ id, categoria: 'arabes', marca: 'M', nombre: id, stock, precio: 1000 });

describe('CartService: tope de stock', () => {
  let cart: CartService;
  let catalogo: Product[] = [];

  beforeEach(() => {
    localStorage.clear();
    catalogo = [];
    TestBed.configureTestingModule({
      providers: [{ provide: ProductsSource, useValue: { fetchAll: async () => catalogo, fetchCategorias: async () => [] } }],
    });
    cart = TestBed.inject(CartService);
  });

  it('no agrega productos sin stock', () => {
    expect(cart.agregar(prod('a', 0))).toBe(0);
    expect(cart.items()).toEqual([]);
  });

  it('no pasa del stock al agregar varias veces', () => {
    const p = prod('a', 2);
    expect(cart.agregar(p)).toBe(1);
    expect(cart.agregar(p, 5)).toBe(1);
    expect(cart.agregar(p)).toBe(0);
    expect(cart.cantidadDe('a')).toBe(2);
    expect(cart.disponiblePara(p)).toBe(0);
  });

  it('cambiar() queda entre 1 y el stock', () => {
    cart.agregar(prod('a', 3));
    cart.cambiar('a', 10);
    expect(cart.cantidadDe('a')).toBe(3);
    cart.cambiar('a', 0);
    expect(cart.cantidadDe('a')).toBe(1);
    cart.cambiar('a', -4);
    expect(cart.cantidadDe('a')).toBe(1);
  });

  it('quitar() lo saca del carrito', () => {
    cart.agregar(prod('a', 3));
    cart.quitar('a');
    expect(cart.items()).toEqual([]);
  });

  it('al llegar el catálogo ajusta el carrito sin colgarse', async () => {
    cart.agregar(prod('a', 5), 4);
    cart.agregar(prod('b', 3));
    cart.agregar(prod('c', 2));
    TestBed.tick();
    // Ahora hay menos stock de "a", "b" se agotó y "c" ya no está.
    catalogo = [prod('a', 2), prod('b', 0)];
    await TestBed.inject(ProductsService).load();
    TestBed.tick();
    expect(cart.items().map((i) => [i.id, i.cantidad])).toEqual([['a', 2]]);
    expect(cart.aviso()).not.toBeNull();
  });
});
