import { Injectable } from '@angular/core';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { environment } from '../../../environments/environment';
import { Database } from '../supabase.types';

export type Db = SupabaseClient<Database>;

/** Cliente de Supabase único para toda la app (sitio público y panel). */
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  readonly client: Db = createClient<Database>(
    environment.supabaseUrl,
    environment.supabasePublishableKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    },
  );

  /** URL pública de una foto del bucket productos. */
  fotoUrl(path: string): string {
    return this.client.storage.from(environment.bucketProductos).getPublicUrl(path).data.publicUrl;
  }
}

/** Mensaje legible de un error de Supabase/Postgres. */
export function mensajeError(e: unknown, fallback = 'Algo salió mal. Probá de nuevo.'): string {
  if (!e) return fallback;
  if (typeof e === 'string') return e;
  const err = e as { message?: string; code?: string };
  if (err.code === '42501') return 'Tu usuario no tiene permiso para hacer esto.';
  if (err.message?.includes('Failed to fetch')) return 'Sin conexión. Revisá internet y probá de nuevo.';
  // Mensajes propios de la base (raise exception) ya vienen en español.
  if (err.code === 'P0001' && err.message) return err.message;
  return err.message || fallback;
}
