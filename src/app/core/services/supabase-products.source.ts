import { Injectable, inject } from '@angular/core';
import { CategoriaSitio, Genero, Product, StockEstado, esPerfume } from '../models/product.model';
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

interface CampoWeb {
  key: string;
  label: string;
}

/** categorias.campos → [{ key, label }], ignorando lo que no tenga forma de campo. */
function leerCampos(raw: unknown): CampoWeb[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((x) => {
    const { key, label } = (x ?? {}) as Record<string, unknown>;
    return typeof key === 'string' && key && typeof label === 'string' && label ? [{ key, label }] : [];
  });
}


/**
 * Catálogo desde la vista `catalogo_publico` con el cliente anon.
 * La vista nunca trae costos: solo estado_stock, unidades disponibles (para
 * el tope del carrito) y el precio minorista en pesos (null sin costo).
 */
@Injectable()
export class SupabaseProductsSource extends ProductsSource {
  private readonly sb = inject(SupabaseService);

  async fetchAll(): Promise<Product[]> {
    const [{ data, error }, cats] = await Promise.all([
      this.sb.client
        .from('catalogo_publico')
        .select('*')
        .order('categoria_orden')
        .order('destacado', { ascending: false })
        .order('marca')
        .order('nombre'),
      // Campos de la ficha de cada categoría (se editan en Ajustes del panel).
      this.sb.client.from('categorias').select('slug, campos'),
    ]);
    if (error) throw error;
    const camposPorSlug = new Map((cats.data ?? []).map((c) => [c.slug, leerCampos(c.campos)]));

    return (data ?? [])
      // La vista ya deja afuera productos y categorías ocultos.
      .filter((r) => r.id && r.nombre && r.categoria_slug)
      .map((r) => {
        const slug = r.categoria_slug!;
        const campos = camposPorSlug.get(slug) ?? [];
        const ficha: Record<string, string> = {};
        const raw = (r.ficha_tecnica ?? {}) as Record<string, unknown>;
        // Solo los campos que hoy tiene la categoría, con su etiqueta actual.
        for (const c of campos) {
          const v = raw[c.key];
          if (typeof v === 'string' && v.trim()) ficha[c.label] = v.trim();
        }
        if (r.presentacion) ficha['Presentación'] = r.presentacion;
        if (r.tipo) ficha['Tipo'] = r.tipo;

        const perfume = esPerfume(slug);
        const fichaClaves = [
          ...(perfume ? ['Género'] : r.tipo || slug === 'vs' || slug === 'vapers' ? ['Tipo'] : []),
          ...campos.map((c) => c.label),
          ...(perfume || slug === 'vs' || r.presentacion ? ['Presentación'] : []),
        ];

        const fotos = r.fotos ?? [];
        return {
          id: r.id!,
          categoria: slug,
          marca: r.marca ?? '',
          nombre: r.nombre!,
          genero: r.genero ? GENERO[r.genero] : undefined,
          tipo: r.tipo ?? undefined,
          estado: ESTADO[r.estado_stock ?? 'a_pedido'] ?? 'pedido',
          foto: fotos.length ? this.sb.fotoUrl(fotos[0]) : undefined,
          descripcion: r.descripcion ?? undefined,
          ficha,
          fichaClaves,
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
