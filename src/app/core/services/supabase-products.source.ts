import { Injectable, inject } from '@angular/core';
import { CategoriaSitio, Genero, Product, StockEstado } from '../models/product.model';
import { SupabaseService } from '../supabase/supabase.service';
import { ProductsSource } from './products-source';

const ESTADO: Record<string, StockEstado> = {
  disponible: 'disponible',
  ultimas_unidades: 'ultimas',
  a_pedido: 'pedido',
};

const GENERO: Record<string, Genero> = {
  Femenino: 'femenino',
  Masculino: 'masculino',
  Unisex: 'unisex',
};

/** Claves de ficha_tecnica (base) a etiquetas de la ficha del sitio. */
const FICHA_LABEL: Record<string, string> = {
  notas_salida: 'Notas de salida',
  notas_corazon: 'Notas de corazón',
  notas_fondo: 'Notas de fondo',
  familia_olfativa: 'Familia olfativa',
  aroma: 'Aroma',
  capacidad: 'Capacidad',
  color: 'Color',
  condicion: 'Condición',
  garantia: 'Garantía',
  bateria: 'Batería',
  resistencia_agua: 'Resistencia al agua',
  conectividad: 'Conectividad',
  chip: 'Chip',
  memoria: 'Memoria',
  almacenamiento: 'Almacenamiento',
  pantalla: 'Pantalla',
  sabor: 'Sabor',
  caladas: 'Caladas',
};

/**
 * Catálogo desde la vista `catalogo_publico` con el cliente anon.
 * La vista nunca trae costos: solo estado_stock, unidades disponibles (para
 * el tope del carrito) y el precio minorista en pesos (null sin costo).
 */
@Injectable()
export class SupabaseProductsSource extends ProductsSource {
  private readonly sb = inject(SupabaseService);

  async fetchAll(): Promise<Product[]> {
    const { data, error } = await this.sb.client
      .from('catalogo_publico')
      .select('*')
      .order('categoria_orden')
      .order('destacado', { ascending: false })
      .order('marca')
      .order('nombre');
    if (error) throw error;

    return (data ?? [])
      // La vista ya deja afuera productos y categorías ocultos.
      .filter((r) => r.id && r.nombre && r.categoria_slug)
      .map((r) => {
        const ficha: Record<string, string> = {};
        const raw = (r.ficha_tecnica ?? {}) as Record<string, unknown>;
        for (const [k, v] of Object.entries(raw)) {
          if (typeof v === 'string' && v.trim()) ficha[FICHA_LABEL[k] ?? k] = v.trim();
        }
        if (r.presentacion) ficha['Presentación'] = r.presentacion;
        if (r.tipo) ficha['Tipo'] = r.tipo;

        const fotos = r.fotos ?? [];
        return {
          id: r.id!,
          categoria: r.categoria_slug!,
          marca: r.marca ?? '',
          nombre: r.nombre!,
          genero: r.genero ? GENERO[r.genero] : undefined,
          tipo: r.tipo ?? undefined,
          estado: ESTADO[r.estado_stock ?? 'a_pedido'] ?? 'pedido',
          foto: fotos.length ? this.sb.fotoUrl(fotos[0]) : undefined,
          descripcion: r.descripcion ?? undefined,
          ficha,
          stock: r.stock_disponible ?? undefined,
          precio: r.precio_ars != null && Number(r.precio_ars) > 0 ? Math.round(Number(r.precio_ars)) : undefined,
        } satisfies Product;
      });
  }

  async fetchCategorias(): Promise<CategoriaSitio[]> {
    // RLS: el público solo ve las categorías con visible_en_web.
    const { data, error } = await this.sb.client
      .from('categorias')
      .select('slug, nombre, visible_en_web')
      .eq('visible_en_web', true)
      .order('orden');
    if (error) throw error;
    return (data ?? []).map((c) => ({ slug: c.slug, nombre: c.nombre }));
  }
}
