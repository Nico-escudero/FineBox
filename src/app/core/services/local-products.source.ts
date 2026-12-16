import { Injectable } from '@angular/core';
import { PRODUCTS } from '../data/products';
import { CATEGORIAS_LOCALES, CategoriaSitio, Product } from '../models/product.model';
import { ProductsSource } from './products-source';

@Injectable()
export class LocalProductsSource extends ProductsSource {
  fetchAll(): Promise<Product[]> {
    return Promise.resolve(PRODUCTS);
  }

  fetchCategorias(): Promise<CategoriaSitio[]> {
    return Promise.resolve(CATEGORIAS_LOCALES);
  }
}
