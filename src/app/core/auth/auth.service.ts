import { Injectable, computed, inject, signal } from '@angular/core';
import { Session } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service';

export type AccesoAdmin = 'sin-sesion' | 'admin' | 'no-admin';

/** Sesión de Supabase Auth + verificación de admin (RPC is_admin). */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sb = inject(SupabaseService);

  private readonly _session = signal<Session | null>(null);
  private readonly _isAdmin = signal<boolean | null>(null);
  private ready: Promise<void>;
  /** Cache de la verificación de admin por usuario. */
  private adminCheck: { userId: string; result: Promise<boolean> } | null = null;

  readonly session = this._session.asReadonly();
  readonly isAdmin = this._isAdmin.asReadonly();
  readonly email = computed(() => this._session()?.user.email ?? '');

  constructor() {
    this.ready = this.sb.client.auth.getSession().then(({ data }) => {
      this._session.set(data.session);
    });
    this.sb.client.auth.onAuthStateChange((_event, session) => {
      const prev = this._session()?.user.id;
      this._session.set(session);
      if (session?.user.id !== prev) {
        this.adminCheck = null;
        this._isAdmin.set(null);
      }
    });
  }

  /** Estado de acceso al panel: sesión y is_admin(). */
  async acceso(): Promise<AccesoAdmin> {
    await this.ready;
    const session = this._session();
    if (!session) return 'sin-sesion';
    return (await this.verificarAdmin(session.user.id)) ? 'admin' : 'no-admin';
  }

  private verificarAdmin(userId: string): Promise<boolean> {
    if (this.adminCheck?.userId !== userId) {
      const result = (async () => {
        const { data, error } = await this.sb.client.rpc('is_admin');
        const ok = !error && data === true;
        this._isAdmin.set(ok);
        return ok;
      })();
      // Un error de red no debe quedar cacheado como "no admin".
      result.then((ok) => {
        if (!ok) this.adminCheck = null;
      });
      this.adminCheck = { userId, result };
    }
    return this.adminCheck.result;
  }

  async signIn(email: string, password: string): Promise<{ error: string | null }> {
    const { error } = await this.sb.client.auth.signInWithPassword({ email, password });
    if (!error) return { error: null };
    if (error.message.toLowerCase().includes('invalid login credentials')) {
      return { error: 'El mail o la contraseña no coinciden.' };
    }
    if (error.message.toLowerCase().includes('email not confirmed')) {
      return { error: 'Todavía no confirmaste tu mail. Revisá tu casilla.' };
    }
    if (error.message.includes('fetch')) {
      return { error: 'Sin conexión. Revisá internet y probá de nuevo.' };
    }
    return { error: 'No pudimos iniciar sesión. Probá de nuevo en un rato.' };
  }

  async signOut(): Promise<void> {
    await this.sb.client.auth.signOut();
    this.adminCheck = null;
    this._isAdmin.set(null);
  }
}
