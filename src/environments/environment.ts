/**
 * Configuración pública del frontend.
 * La publishable key (anon) es pública por diseño: todo permiso depende de RLS + is_admin().
 * NUNCA pongas acá la service_role key.
 */
export const environment = {
  supabaseUrl: 'https://cqdhgtiajawfthmdlczl.supabase.co',
  supabasePublishableKey: 'sb_publishable_wu7JA_u2uAQHLOyWTvYHPg_BliOt3LP',
  bucketProductos: 'productos',
};
