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
      <div class="login-card">
        <div class="login-hd">
          <img class="logo-img" src="img/logo-finebox-blanco.png" alt="FineBox Tandil" width="126" height="52" />
          <img class="masc" src="img/mascota-mayorista.webp" alt="" width="240" height="211" />
        </div>

        @if (sinAcceso()) {
          <div class="login-bd">
            <h1 class="disp">Sin acceso</h1>
            <div class="login-err" role="alert">
              <ad-icon name="alerta" />
              Tu usuario no tiene acceso al panel
            </div>
            <p>
              Entraste como <b>{{ auth.email() || 'otro usuario' }}</b>. Si sos la dueña, pedile al
              desarrollador que te dé permisos de admin.
            </p>
            <button type="button" class="btn b-ink" (click)="cerrarSesion()">Cerrar sesión</button>
            <a class="volver" routerLink="/">Volver al sitio</a>
          </div>
        } @else {
          <form class="login-bd" [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
            <h1 class="disp">Panel admin</h1>
            <p>Ingresá con tu mail y contraseña.</p>

            @if (error(); as err) {
              <div class="login-err" role="alert">
                <ad-icon name="alerta" />
                {{ err }}
              </div>
            }

            <div class="fl">
              <label for="email">Mail</label>
              <input
                id="email"
                class="inp"
                type="email"
                formControlName="email"
                autocomplete="username"
                inputmode="email"
                [class.err]="invalido('email')"
                [attr.aria-invalid]="invalido('email')"
                [attr.aria-describedby]="invalido('email') ? 'email-err' : null"
              />
              @if (invalido('email')) {
                <span class="errmsg" id="email-err">Escribí un mail válido.</span>
              }
            </div>
            <div class="fl">
              <label for="pass">Contraseña</label>
              <input
                id="pass"
                class="inp"
                type="password"
                formControlName="password"
                autocomplete="current-password"
                [class.err]="invalido('password')"
                [attr.aria-invalid]="invalido('password')"
                [attr.aria-describedby]="invalido('password') ? 'pass-err' : null"
              />
              @if (invalido('password')) {
                <span class="errmsg" id="pass-err">Escribí tu contraseña.</span>
              }
            </div>
            <button type="submit" class="btn b-or" [disabled]="enviando()">
              {{ enviando() ? 'Ingresando…' : 'Ingresar' }}
            </button>
            <a class="volver" routerLink="/">Volver al sitio</a>
          </form>
        }
      </div>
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

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  protected sinAcceso(): boolean {
    return this.denegado() || this.acceso() === 'denegado';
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
