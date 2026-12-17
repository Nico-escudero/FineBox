// Generado con `supabase gen types typescript` (proyecto finebox-tandil).
// Los helpers Tables/TablesInsert/TablesUpdate del final están simplificados.
export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      admins: {
        Row: {
          user_id: string
        }
        ComputedFields: never
        Insert: {
          user_id: string
        }
        Update: {
          user_id?: string
        }
        Relationships: []
      }
      categorias: {
        Row: {
          campos: Json
          id: number
          nombre: string
          orden: number
          slug: string
          visible_en_web: boolean
        }
        ComputedFields: never
        Insert: {
          campos?: Json
          id?: never
          nombre: string
          orden?: number
          slug: string
          visible_en_web?: boolean
        }
        Update: {
          campos?: Json
          id?: never
          nombre?: string
          orden?: number
          slug?: string
          visible_en_web?: boolean
        }
        Relationships: []
      }
      configuracion_precios: {
        Row: {
          dolar_blue_venta: number
          id: boolean
          margen_mayorista_ext_pct: number
          margen_mayorista_pct: number
          margen_minorista_pct: number
          pasador_pct: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          dolar_blue_venta?: number
          id?: boolean
          margen_mayorista_ext_pct?: number
          margen_mayorista_pct?: number
          margen_minorista_pct?: number
          pasador_pct?: number
          updated_at?: string
        }
        Update: {
          dolar_blue_venta?: number
          id?: boolean
          margen_mayorista_ext_pct?: number
          margen_mayorista_pct?: number
          margen_minorista_pct?: number
          pasador_pct?: number
          updated_at?: string
        }
        Relationships: []
      }
      movimientos_stock: {
        Row: {
          cantidad: number
          created_at: string
          created_by: string | null
          id: string
          motivo: string
          nota: string | null
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          created_at?: string
          created_by?: string | null
          id?: string
          motivo: string
          nota?: string | null
          producto_id: string
        }
        Update: {
          cantidad?: number
          created_at?: string
          created_by?: string | null
          id?: string
          motivo?: string
          nota?: string | null
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimientos_stock_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimientos_stock_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "lista_precios"
            referencedColumns: ["producto_id"]
          },
          {
            foreignKeyName: "movimientos_stock_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      nota_items: {
        Row: {
          cantidad: number
          categoria: string
          descripcion: string
          id: string
          importe: number
          nota_id: string
          orden: number
          precio_unitario: number
          producto_id: string | null
        }
        ComputedFields: never
        Insert: {
          cantidad: number
          categoria: string
          descripcion: string
          id?: string
          importe: number
          nota_id: string
          orden: number
          precio_unitario: number
          producto_id?: string | null
        }
        Update: {
          cantidad?: number
          categoria?: string
          descripcion?: string
          id?: string
          importe?: number
          nota_id?: string
          orden?: number
          precio_unitario?: number
          producto_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "nota_items_nota_id_fkey"
            columns: ["nota_id"]
            isOneToOne: false
            referencedRelation: "notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_items_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nota_items_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "lista_precios"
            referencedColumns: ["producto_id"]
          },
          {
            foreignKeyName: "nota_items_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      notas: {
        Row: {
          cliente: string | null
          created_at: string
          created_by: string | null
          descuenta_stock: boolean
          dolar_blue_venta: number
          id: string
          moneda: string
          numero: number
          tipo_venta: string
          total: number
        }
        ComputedFields: never
        Insert: {
          cliente?: string | null
          created_at?: string
          created_by?: string | null
          descuenta_stock: boolean
          dolar_blue_venta: number
          id?: string
          moneda: string
          numero?: never
          tipo_venta: string
          total?: number
        }
        Update: {
          cliente?: string | null
          created_at?: string
          created_by?: string | null
          descuenta_stock?: boolean
          dolar_blue_venta?: number
          id?: string
          moneda?: string
          numero?: never
          tipo_venta?: string
          total?: number
        }
        Relationships: []
      }
      pasadores: {
        Row: {
          created_at: string
          id: number
          nombre: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          nombre: string
          tipo: string
          valor: number
        }
        Update: {
          created_at?: string
          id?: never
          nombre?: string
          tipo?: string
          valor?: number
        }
        Relationships: []
      }
      producto_costos: {
        Row: {
          costo_usd: number
          pasador_ars: number
          pasador_pct: number
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          costo_usd?: number
          pasador_ars?: number
          pasador_pct?: number
          producto_id: string
        }
        Update: {
          costo_usd?: number
          pasador_ars?: number
          pasador_pct?: number
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "producto_costos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: true
            referencedRelation: "catalogo_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producto_costos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: true
            referencedRelation: "lista_precios"
            referencedColumns: ["producto_id"]
          },
          {
            foreignKeyName: "producto_costos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: true
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      producto_fotos: {
        Row: {
          alt: string | null
          id: string
          orden: number
          path: string
          producto_id: string
        }
        ComputedFields: never
        Insert: {
          alt?: string | null
          id?: string
          orden?: number
          path: string
          producto_id: string
        }
        Update: {
          alt?: string | null
          id?: string
          orden?: number
          path?: string
          producto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "producto_fotos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "catalogo_publico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "producto_fotos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "lista_precios"
            referencedColumns: ["producto_id"]
          },
          {
            foreignKeyName: "producto_fotos_producto_id_fkey"
            columns: ["producto_id"]
            isOneToOne: false
            referencedRelation: "productos"
            referencedColumns: ["id"]
          },
        ]
      }
      productos: {
        Row: {
          categoria_id: number
          created_at: string
          descripcion: string | null
          destacado: boolean
          estado_stock: string | null
          ficha_tecnica: NonNullable<Json>
          genero: string | null
          id: string
          marca: string | null
          nombre: string
          presentacion: string | null
          stock: number
          tipo: string | null
          updated_at: string
          visible_en_web: boolean
        }
        ComputedFields: never
        Insert: {
          categoria_id: number
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          estado_stock?: never
          ficha_tecnica?: NonNullable<Json>
          genero?: string | null
          id?: string
          marca?: string | null
          nombre: string
          presentacion?: string | null
          stock?: number
          tipo?: string | null
          updated_at?: string
          visible_en_web?: boolean
        }
        Update: {
          categoria_id?: number
          created_at?: string
          descripcion?: string | null
          destacado?: boolean
          estado_stock?: never
          ficha_tecnica?: NonNullable<Json>
          genero?: string | null
          id?: string
          marca?: string | null
          nombre?: string
          presentacion?: string | null
          stock?: number
          tipo?: string | null
          updated_at?: string
          visible_en_web?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "productos_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      catalogo_publico: {
        Row: {
          categoria_nombre: string | null
          categoria_orden: number | null
          categoria_slug: string | null
          descripcion: string | null
          destacado: boolean | null
          estado_stock: string | null
          ficha_tecnica: Json | null
          fotos: string[] | null
          genero: string | null
          id: string | null
          marca: string | null
          nombre: string | null
          precio_ars: number | null
          stock_disponible: number | null
          presentacion: string | null
          tipo: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      lista_precios: {
        Row: {
          base_usd: number | null
          categoria_nombre: string | null
          categoria_orden: number | null
          categoria_slug: string | null
          costo_usd: number | null
          falta_costo: boolean | null
          marca: string | null
          mayorista_ars: number | null
          mayorista_ext_ars: number | null
          mayorista_ext_usd: number | null
          mayorista_usd: number | null
          minorista_ars: number | null
          minorista_usd: number | null
          nombre: string | null
          pasador_ars: number | null
          pasador_pct: number | null
          producto_id: string | null
          stock: number | null
          visible_en_web: boolean | null
        }
        ComputedFields: never
        Relationships: []
      }
      resumen_admin: {
        Row: {
          productos_cargados: number | null
          sin_costo: number | null
          sin_stock: number | null
          stock_valorizado_usd: number | null
          unidades_en_stock: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      aplicar_pasador_global: {
        Args: { p_pasador: number }
        Returns: undefined
      }
      precio_publico: {
        Args: { p_producto: string }
        Returns: number
      }
      stock_publico: {
        Args: { p_producto: string }
        Returns: number
      }
      crear_nota: {
        Args: {
          p_cliente?: string
          p_descontar?: boolean
          p_items: Json
          p_moneda: string
          p_tipo_venta: string
        }
        Returns: {
          cliente: string | null
          created_at: string
          created_by: string | null
          descuenta_stock: boolean
          dolar_blue_venta: number
          id: string
          moneda: string
          numero: number
          tipo_venta: string
          total: number
        }
        SetofOptions: {
          from: "*"
          to: "notas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database["public"]

export type Tables<T extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])> =
  (DefaultSchema["Tables"] & DefaultSchema["Views"])[T] extends { Row: infer R } ? R : never

export type TablesInsert<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T] extends { Insert: infer I } ? I : never

export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T] extends { Update: infer U } ? U : never
