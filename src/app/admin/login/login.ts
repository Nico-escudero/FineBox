import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Icon } from '../shared/icon';

@Component({
  selector: 'ad-login',
  imports: [ReactiveFormsModule, RouterLink, Icon],
  template: `
    <div class="ad ad-login">
      <aside class="login-brand" aria-hidden="true">
        <img class="logo-img" src="img/logo-finebox-blanco.png" alt="" width="126" height="52" />
        <div class="brand-copy">
          <p class="kick">Panel de gestión</p>
          <p class="disp brand-tit">Todo el negocio,<br /><span>en un lugar.</span></p>
          <ul class="brand-list">
            <li><ad-icon name="stock" /> Stock al día</li>
            <li><ad-icon name="precios" /> Precios con el dólar</li>
            <li><ad-icon name="factura" /> Facturación</li>
          </ul>
        </div>
        <img class="masc" src="img/mascota-mayorista.webp" alt="" width="240" height="211" />
        <p class="brand-foot">FineBox Tandil</p>
      </aside>

      <main class="login-main">
        <img class="logo-mob" src="img/logo-finebox-negro.png" alt="FineBox Tandil" width="126" height="52" />

        @if (sinAcceso()) {
          <div class="login-bd">
            <span class="badge-lock"><ad-icon name="candado" /></span>
            <h1 class="disp">Sin acceso</h1>
            <div class="login-err" role="alert">
              <ad-icon name="alerta" />
              Tu usuario no tiene acceso al panel
            </div>
            <p class="sub">
              Entraste como <b>{{ auth.email() || 'otro usuario' }}</b>. Si sos la dueña, pedile al
              desarrollador que te dé permisos de admin.
            </p>
            <button type="button" class="btn b-ink" (click)="cerrarSesion()">
              <ad-icon name="salir" /> Cerrar sesión
            </button>
            <a class="volver" routerLink="/"><ad-icon name="izq" /> Volver al sitio</a>
          </div>
        } @else {
          <form class="login-bd" [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
            <span class="badge-lock"><ad-icon name="candado" /></span>
            <h1 class="disp">Panel admin</h1>
            <p class="sub">Ingresá con tu mail y contraseña para administrar la tienda.</p>

            @if (error(); as err) {
              <div class="login-err" [class.shake]="shake()" role="alert">
                <ad-icon name="alerta" />
                {{ err }}
              </div>
            }

            <div class="fl">
              <label for="email">Mail</label>
              <div class="field" [class.err]="invalido('email')">
                <ad-icon name="mail" />
                <input
                  id="email"
                  class="inp"
                  type="email"
                  formControlName="email"
                  autocomplete="username"
                  inputmode="email"
                  placeholder="tu@mail.com"
                  spellcheck="false"
                  [class.err]="invalido('email')"
                  [attr.aria-invalid]="invalido('email')"
                  [attr.aria-describedby]="invalido('email') ? 'email-err' : null"
                />
              </div>
              @if (invalido('email')) {
                <span class="errmsg" id="email-err">Escribí un mail válido.</span>
              }
            </div>
            <div class="fl">
              <label for="pass">Contraseña</label>
              <div class="field" [class.err]="invalido('password')">
                <ad-icon name="candado" />
                <input
                  id="pass"
                  class="inp"
                  [type]="verPass() ? 'text' : 'password'"
                  formControlName="password"
                  autocomplete="current-password"
                  placeholder="••••••••"
                  [class.err]="invalido('password')"
                  [attr.aria-invalid]="invalido('password')"
                  [attr.aria-describedby]="invalido('password') ? 'pass-err' : mayus() ? 'caps' : null"
                  (keydown)="detectarMayus($event)"
                  (keyup)="detectarMayus($event)"
                  (blur)="mayus.set(false)"
                />
                <button
                  type="button"
                  class="eye"
                  (click)="verPass.set(!verPass())"
                  [attr.aria-label]="verPass() ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  [attr.aria-pressed]="verPass()"
                >
                  <ad-icon [name]="verPass() ? 'ojo-off' : 'ojo'" />
                </button>
              </div>
              @if (invalido('password')) {
                <span class="errmsg" id="pass-err">Escribí tu contraseña.</span>
              } @else if (mayus()) {
                <span class="caps" id="caps"><ad-icon name="arriba" /> Bloq Mayús está activado</span>
              }
            </div>
            <button type="submit" class="btn b-or submit" [disabled]="enviando()" [attr.aria-busy]="enviando()">
              @if (enviando()) {
                <span class="spin" aria-hidden="true"></span> Ingresando…
              } @else {
                Ingresar <ad-icon name="der" />
              }
            </button>
            <a class="volver" routerLink="/"><ad-icon name="izq" /> Volver al sitio</a>
          </form>
        }
      </main>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);

  /** ?acceso=denegado lo pone el guard cuando hay sesión pero no es admin. */
  readonly acceso = input<string>();

  protected readonly error = signal<string | null>(null);
  protected readonly enviando = signal(false);
  protected readonly denegado = signal(false);
  protected readonly verPass = signal(false);
  protected readonly mayus = signal(false);
  protected readonly shake = signal(false);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected sinAcceso(): boolean {
    return this.denegado() || this.acceso() === 'denegado';
  }

  protected detectarMayus(e: KeyboardEvent): void {
    if (typeof e.getModifierState === 'function') this.mayus.set(e.getModifierState('CapsLock'));
  }

  protected invalido(campo: 'email' | 'password'): boolean {
    const c = this.form.controls[campo];
    return c.invalid && (c.touched || c.dirty);
  }

  protected async ingresar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.enviando()) return;
    this.enviando.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    const { error } = await this.auth.signIn(email.trim(), password);
    if (error) {
      this.error.set(error);
      // Reinicia la animación de sacudida en cada intento fallido.
      this.shake.set(false);
      requestAnimationFrame(() => this.shake.set(true));
      this.enviando.set(false);
      return;
    }
    const acceso = await this.auth.acceso();
    this.enviando.set(false);
    if (acceso === 'admin') {
      await this.router.navigateByUrl('/admin/resumen');
    } else {
      this.denegado.set(true);
    }
  }

  protected async cerrarSesion(): Promise<void> {
    await this.auth.signOut();
    this.denegado.set(false);
    this.form.reset();
    await this.router.navigate(['/admin/login']);
  }
}
